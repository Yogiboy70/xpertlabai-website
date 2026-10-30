/* Shreyas FAQ matcher: picks the nearest approved answer. No AI call, no cost.
   Score = key phrases found in the question + word overlap with the FAQ's sample questions.
   Below the threshold, Shreyas says he has no approved answer (id "no-match"). */
(function (root) {
  var STOP = ('a an the is are am was were be been do does did can could will would shall should may might i me my we our us you your ' +
    'it its this that these those of in on at to for from with by about as and or but if so not no yes what which who whom how why when where ' +
    'there here tell please just really also any some much many more most very get got have has had want need like know shreyas xpert lab ai').split(' ');
  var STOPSET = {}; STOP.forEach(function (w) { STOPSET[w] = 1; });
  var PRICE = /\b(price|prices|pricing|cost|costs|how much|fee|fees|charges|quote|subscription|expensive|budget)\b/;

  function norm(s) { return (' ' + String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9.'/&\- ]+/g, ' ').replace(/\s+/g, ' ') + ' '); }
  function tokens(s) { return norm(s).trim().split(' ').filter(function (w) { return w.length > 1 && !STOPSET[w]; }).map(stem); }
  function stem(w) { return w.replace(/(ing|ers|er|es|s)$/, '').replace(/'s$/, ''); }
  function hasKey(text, k) {
    k = k.toLowerCase();
    if (k.length <= 3) return new RegExp('(^|[^a-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(text);
    return text.indexOf(k) > -1;
  }
  function overlap(qt, st) {
    if (!qt.length || !st.length) return 0;
    var set = {}; st.forEach(function (w) { set[w] = 1; });
    var hit = qt.filter(function (w) { return set[w]; }).length;
    return hit / Math.max(qt.length, st.length * 0.6);
  }

  function match(question, faq) {
    var text = norm(question), qt = tokens(question);
    var trimmed = text.trim();
    var byId = {}; faq.forEach(function (f) { byId[f.id] = f; });
    if (!trimmed) return { faq: byId['no-match'], score: 0 };
    // Short greetings and goodbyes.
    if (/^(hi|hello|hey|namaste|namaskar|hii+|good (morning|afternoon|evening))( shreyas| there| team)?[ !.]*$/.test(trimmed)) return { faq: byId['hello'], score: 9 };
    if (/^(ok |okay )?(thanks|thank you|thank u|bye|goodbye|that'?s all|see you)( shreyas| so much| bye)*[ !.]*$/.test(trimmed)) return { faq: byId['goodbye'], score: 9 };
    // Any price question gets the pricing answer: never a figure.
    if (PRICE.test(text)) return { faq: byId['pricing'], score: 9 };

    var best = null, bestScore = 0, ranked = [];
    faq.forEach(function (f) {
      if (f.id === 'no-match' || f.id === 'hello' || f.id === 'goodbye') return;
      // Key phrases: the strongest counts fully, each extra one less, so a general
      // product answer with many keys does not drown a specific one.
      var w = [];
      (f.keys || []).forEach(function (k) { if (hasKey(text, k)) w.push(k.indexOf(' ') > -1 ? 3 : (k.length > 6 ? 2.5 : (k.length > 4 ? 2 : 1.5))); });
      w.sort(function (a, b) { return b - a; });
      var s = 0, fac = 1; w.forEach(function (x) { s += x * fac; fac *= 0.5; });
      var sim = 0;
      [f.q].concat(f.alt || []).forEach(function (a) { sim = Math.max(sim, overlap(qt, tokens(a))); });
      s += sim * 6;
      ranked.push([f.id, Math.round(s * 10) / 10]);
      if (s > bestScore) { bestScore = s; best = f; }
    });
    ranked.sort(function (a, b) { return b[1] - a[1]; });
    // Hinglish questions: the answers are in English and approved only for English questions,
    // so anything that is not a clear match goes to the human route.
    var hinglish = /\b(kya|aap|hai|hain|ho|kaise|kaun|kitna|mujhe|hum|nahi|kyun)\b/.test(text);
    if (!best || bestScore < 2.4 || (hinglish && bestScore < 4)) return { faq: byId['no-match'], score: bestScore, ranked: ranked.slice(0, 3) };
    return { faq: best, score: bestScore, ranked: ranked.slice(0, 3) };
  }

  root.shreyasMatch = match;
  if (typeof module !== 'undefined') module.exports = match;
})(typeof window !== 'undefined' ? window : this);
