/* Local ORBIT saves: hi-score plus recent match results.
   Result shape is season/league ready: teams, score, date. No network. */
(function (root) {
  'use strict';

  var STORE = 'orbit.v1';
  var MAX_RESULTS = 40;

  function empty() {
    return { hi: 0, results: [] };
  }

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE) || '{}');
      return {
        hi: raw.hi | 0,
        results: Array.isArray(raw.results) ? raw.results : []
      };
    } catch (e) {
      return empty();
    }
  }

  function write(store) {
    try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {}
  }

  function recordMatch(result) {
    var store = load();
    store.results.unshift(result);
    if (store.results.length > MAX_RESULTS) store.results.length = MAX_RESULTS;
    if (result && result.homeId === 'barnacles' && result.score && result.score.home > store.hi) {
      store.hi = result.score.home;
    }
    write(store);
    return store;
  }

  root.ORBIT_SAVE = {
    load: load,
    recordMatch: recordMatch,
    hi: function () { return load().hi; },
    results: function () { return load().results; }
  };
})(window);
