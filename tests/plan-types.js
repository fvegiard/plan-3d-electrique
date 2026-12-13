/* Plan d'essai inventé : un mur oblique, un mur-rideau, tous les types d'appareils, du mobilier lu, un point d'arrivée. */
window.PLAN_DATA = {
 "title": "Plan d'essai — types et murs obliques",
 "subtitle": "Données inventées pour les tests du skill.",
 "sample": true, "source": "", "fitout": false, "site": false, "cladding": "neutre",
 "defaults": {"H": 3.0, "S": 2.4, "P": 3.6},
 "rooms": [
  {"id": "salle", "name": "Salle", "x0": 0, "z0": 0, "x1": 12, "z1": 8, "kind": "accueil", "fini": "tuile", "sw": [[0.2, 4, "z"]],
   "lum": [[2, 2], [5, 2, "2x2"], [8, 2, "rond"], [10, 2, "susp"], [6, 5, "rail", 4.8, "x"], [2, 6, "rail", 2.4, "z"]],
   "prises": [[3, 0.15, "N"], [9, 7.85, "S"]],
   "autres": [[11.8, 4, "sortie"], [6, 0.2, "urgence"], [6, 4, "fumee"], [0.2, 6, "manuel"], [11.8, 1, "sonore"]]},
  {"id": "depot", "name": "Dépôt", "x0": 12, "z0": 0, "x1": 18, "z1": 8, "kind": "entrepot", "fini": "beton", "sw": [],
   "lum": [[15, 2], [15, 6, "haut"]], "prises": [], "autres": [[15, 4, "chaleur"]]}
 ],
 "walls": [
  {"a": [0, 0], "b": [18, 0], "ext": true, "o": [{"c": 5, "w": 6, "t": "vitrage"}]},
  {"a": [18, 0], "b": [18, 8], "ext": true, "o": []},
  {"a": [0, 8], "b": [18, 8], "ext": true, "o": [{"c": 9, "w": 1.8, "t": "gdoor"}]},
  {"a": [0, 0], "b": [0, 8], "ext": true, "o": []},
  {"a": [12, 0], "b": [12, 8], "o": [{"c": 4, "w": 0.9, "t": "door", "d": 1}]},
  {"a": [3, 8], "b": [6, 5], "o": [{"c": 2.1, "w": 0.9, "t": "door"}]}
 ],
 "panel": {"x": 17.8, "z": 4, "face": "O", "arrivee": true},
 "mobilier": [{"x0": 7, "z0": 3, "x1": 9.4, "z1": 3.9, "k": "table"}, {"x0": 1, "z0": 0.3, "x1": 4, "z1": 0.9, "k": "comptoir"}, {"x0": 4.2, "z0": 0.3, "x1": 5, "z1": 1.0, "k": "frigo"}, {"x0": 7.4, "z0": 4.1, "x1": 7.9, "z1": 4.6, "k": "siege"}, {"x0": 13, "z0": 6.8, "x1": 16, "z1": 7.5, "k": "rayon"}]
};
