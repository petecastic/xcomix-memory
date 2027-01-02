/* ORBIT team catalog. Add a world by appending a team object here.
   Playable v1 uses the first two entries: home Barnacles, away Harbor Watch. */
(function (root) {
  'use strict';

  var TEAMS = [
    {
      id: 'barnacles',
      name: 'Bristol Barnacles',
      short: 'BARNACLES',
      world: 'Bristol',
      colors: {
        primary: '#1ad0e8',
        secondary: '#0b6d80',
        glow: '#3ef0ff',
        hud: '#3ef0ff'
      },
      roster: [
        { id: 'barnacles-1', name: 'Rip', role: 'skipper' },
        { id: 'barnacles-2', name: 'Pearl', role: 'wing' },
        { id: 'barnacles-3', name: 'Kelp', role: 'anchor' }
      ],
      style: {
        id: 'balanced',
        speed: 1,
        humanSpeed: 1.12,
        shootRange: 82,
        shotError: 0.035,
        aiShotError: 0.15,
        steal: 2.4,
        aiSteal: 1.25,
        passBias: 0.62,
        holdBeforeShot: 0.4
      }
    },
    {
      id: 'harbor-watch',
      name: 'Harbor Watch',
      short: 'HARBOR',
      world: 'Harbor',
      colors: {
        primary: '#ff4d7a',
        secondary: '#8a1838',
        glow: '#ff2e63',
        hud: '#ff2e63'
      },
      roster: [
        { id: 'harbor-1', name: 'Lantern', role: 'skipper' },
        { id: 'harbor-2', name: 'Buoy', role: 'wing' },
        { id: 'harbor-3', name: 'Wake', role: 'anchor' }
      ],
      style: {
        id: 'press',
        speed: 0.96,
        humanSpeed: 1.08,
        shootRange: 74,
        shotError: 0.04,
        aiShotError: 0.17,
        steal: 2.2,
        aiSteal: 1.45,
        passBias: 0.4,
        holdBeforeShot: 0.58
      }
    }
  ];

  function byId(id) {
    for (var i = 0; i < TEAMS.length; i++) {
      if (TEAMS[i].id === id) return TEAMS[i];
    }
    return null;
  }

  root.ORBIT_TEAMS = {
    list: TEAMS,
    byId: byId,
    defaultMatch: function () {
      return { homeId: 'barnacles', awayId: 'harbor-watch' };
    }
  };
})(window);
