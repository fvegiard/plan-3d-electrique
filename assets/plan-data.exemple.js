/* Données du plan. Le contenu entre = et ; est du JSON strict. */
window.PLAN_DATA = {
 "title": "Plan de construction 3D",
 "subtitle": "Bâtiment commercial de 540 m², calculé à partir du plan dans ta page.",
 "sample": true,
 "source": "",
 "defaults": {
  "H": 3.0,
  "S": 2.4,
  "P": 3.6
 },
 "rooms": [
  {
   "id": "entrepot",
   "name": "Entrepôt",
   "x0": 0,
   "z0": 0,
   "x1": 14,
   "z1": 18,
   "kind": "entrepot",
   "sw": [
    [
     10.75,
     17.8,
     "x"
    ],
    [
     13.88,
     9.85,
     "z"
    ]
   ]
  },
  {
   "id": "bureau1",
   "name": "Bureau 1",
   "x0": 14,
   "z0": 0,
   "x1": 19,
   "z1": 8,
   "kind": "bureau",
   "sw": [
    [
     17.25,
     7.88,
     "x"
    ]
   ]
  },
  {
   "id": "bureau2",
   "name": "Bureau 2",
   "x0": 19,
   "z0": 0,
   "x1": 24,
   "z1": 8,
   "kind": "bureau",
   "sw": [
    [
     22.25,
     7.88,
     "x"
    ]
   ]
  },
  {
   "id": "conf",
   "name": "Salle de conférence",
   "x0": 24,
   "z0": 0,
   "x1": 30,
   "z1": 8,
   "kind": "reunion",
   "sw": [
    [
     27.8,
     7.88,
     "x"
    ]
   ]
  },
  {
   "id": "corridor",
   "name": "Corridor",
   "x0": 14,
   "z0": 8,
   "x1": 30,
   "z1": 10,
   "kind": "circulation",
   "sw": [
    [
     14.75,
     8.12,
     "x"
    ]
   ]
  },
  {
   "id": "elec",
   "name": "Salle électrique",
   "x0": 14,
   "z0": 10,
   "x1": 17.5,
   "z1": 14,
   "kind": "technique",
   "sw": [
    [
     16.5,
     10.12,
     "x"
    ]
   ]
  },
  {
   "id": "rangement",
   "name": "Rangement",
   "x0": 14,
   "z0": 14,
   "x1": 17.5,
   "z1": 18,
   "kind": "circulation",
   "sw": [
    [
     14.12,
     16.75,
     "z"
    ]
   ]
  },
  {
   "id": "cuisine",
   "name": "Cuisinette",
   "x0": 17.5,
   "z0": 10,
   "x1": 22,
   "z1": 14,
   "kind": "service",
   "sw": [
    [
     20.5,
     10.12,
     "x"
    ]
   ]
  },
  {
   "id": "toilettes",
   "name": "Toilettes",
   "x0": 17.5,
   "z0": 14,
   "x1": 22,
   "z1": 18,
   "kind": "service",
   "sw": [
    [
     21.88,
     16.75,
     "z"
    ]
   ]
  },
  {
   "id": "reception",
   "name": "Réception",
   "x0": 22,
   "z0": 10,
   "x1": 30,
   "z1": 18,
   "kind": "accueil",
   "sw": [
    [
     27.6,
     10.12,
     "x"
    ]
   ]
  }
 ],
 "walls": [
  {
   "a": [
    0,
    0
   ],
   "b": [
    30,
    0
   ],
   "ext": true,
   "o": [
    {
     "c": 16.5,
     "w": 2.4,
     "t": "win"
    },
    {
     "c": 21.5,
     "w": 2.4,
     "t": "win"
    },
    {
     "c": 27,
     "w": 3.6,
     "t": "win"
    }
   ]
  },
  {
   "a": [
    30,
    0
   ],
   "b": [
    30,
    18
   ],
   "ext": true,
   "o": [
    {
     "c": 4,
     "w": 2.4,
     "t": "win"
    },
    {
     "c": 14,
     "w": 3,
     "t": "win"
    }
   ]
  },
  {
   "a": [
    0,
    18
   ],
   "b": [
    30,
    18
   ],
   "ext": true,
   "o": [
    {
     "c": 5,
     "w": 3.6,
     "t": "garage"
    },
    {
     "c": 10,
     "w": 0.9,
     "t": "door",
     "d": -1
    },
    {
     "c": 23.5,
     "w": 1.8,
     "t": "win"
    },
    {
     "c": 26.5,
     "w": 1.8,
     "t": "gdoor"
    }
   ]
  },
  {
   "a": [
    0,
    0
   ],
   "b": [
    0,
    18
   ],
   "ext": true,
   "o": []
  },
  {
   "a": [
    14,
    0
   ],
   "b": [
    14,
    18
   ],
   "o": [
    {
     "c": 9,
     "w": 1.0,
     "t": "door",
     "d": -1
    },
    {
     "c": 16,
     "w": 0.9,
     "t": "door",
     "d": 1
    }
   ]
  },
  {
   "a": [
    14,
    8
   ],
   "b": [
    30,
    8
   ],
   "o": [
    {
     "c": 2.5,
     "w": 0.9,
     "t": "door",
     "d": -1
    },
    {
     "c": 7.5,
     "w": 0.9,
     "t": "door",
     "d": -1
    },
    {
     "c": 13,
     "w": 0.9,
     "t": "door",
     "d": -1
    }
   ]
  },
  {
   "a": [
    14,
    10
   ],
   "b": [
    30,
    10
   ],
   "o": [
    {
     "c": 1.75,
     "w": 0.9,
     "t": "door",
     "d": 1
    },
    {
     "c": 5.75,
     "w": 0.9,
     "t": "door",
     "d": 1
    },
    {
     "c": 12,
     "w": 2.4,
     "t": "open"
    }
   ]
  },
  {
   "a": [
    19,
    0
   ],
   "b": [
    19,
    8
   ],
   "o": []
  },
  {
   "a": [
    24,
    0
   ],
   "b": [
    24,
    8
   ],
   "o": []
  },
  {
   "a": [
    17.5,
    10
   ],
   "b": [
    17.5,
    18
   ],
   "o": []
  },
  {
   "a": [
    14,
    14
   ],
   "b": [
    22,
    14
   ],
   "o": []
  },
  {
   "a": [
    22,
    10
   ],
   "b": [
    22,
    18
   ],
   "o": [
    {
     "c": 6,
     "w": 0.9,
     "t": "door",
     "d": -1
    }
   ]
  }
 ],
 "panel": {
  "x": 14.16,
  "z": 12,
  "face": "E"
 },
 "trunk": {
  "axis": "x",
  "at": 9
 },
 "trays": [
  {
   "x0": 14.3,
   "z0": 8.84,
   "x1": 29.6,
   "z1": 9.42
  },
  {
   "x0": 14.3,
   "z0": 8.84,
   "x1": 14.72,
   "z1": 12.2
  }
 ],
 "equipment": [
  {
   "x0": 14.08,
   "z0": 12.7,
   "x1": 14.5,
   "z1": 13.4,
   "y0": 0.2,
   "y1": 1.7
  }
 ],
 "structure": {
  "columns": [
   [
    7,
    6
   ],
   [
    7,
    12
   ]
  ],
  "beams": [
   {
    "a": [
     7,
     0.2
    ],
    "b": [
     7,
     17.8
    ]
   }
  ],
  "joists": [
   {
    "x0": 0,
    "z0": 0,
    "x1": 14,
    "z1": 18,
    "step": 1.5
   }
  ]
 },
 "dims": [
  {
   "axis": "x",
   "a": 0,
   "b": 14,
   "at": 20
  },
  {
   "axis": "x",
   "a": 14,
   "b": 30,
   "at": 20
  }
 ],
 "views": [
  {
   "name": "Bureaux",
   "at": [
    21.5,
    5.8
   ],
   "r": 37,
   "az": 1.22,
   "pol": 0.74
  },
  {
   "name": "Entrepôt",
   "at": [
    7,
    9
   ],
   "r": 36,
   "az": 2.45,
   "pol": 0.95
  },
  {
   "name": "Salle électrique",
   "at": [
    17.2,
    12.4
   ],
   "r": 27,
   "az": 0.95,
   "pol": 0.6
  }
 ]
};
