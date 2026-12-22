// The cards of [Scale game], rules v0.8. Names and physics are drafts for review
// (the same list as CARDS8 in scale_game/simulation/simulate_physics.py).

export const RUNGS = ["molecule", "organelle", "cell", "tissue", "structure", "chamber", "organ", "body"];
export const SIZES = ["10 nm", "1 to 2 µm", "100 µm", "1 mm", "1 to 2 cm", "5 cm", "12 cm", "1.7 m"];
export const TOP = RUNGS.length - 1;
export const MOLECULE = 0;
export const ORGAN = 6;
export const PHYS = ["E", "M", "F"];
export const PHYS_NAME = { E: "Electrical", M: "Mechanical", F: "Fluid" };
export const NEXT_BEAT = { E: "M", M: "F", F: "E" };
export const HAND = 7;        // cards dealt to each player
export const MAX_CHAIN = 3;   // most cards a turn

// 5 element cards a rung: [name, physics]. Electrical on 25 cards, Mechanical on 25, Fluid on 24.
export const ELEMENTS = [
  [["Nav1.5 channel", "E"], ["hERG channel", "E"], ["connexin 43", "E"], ["ryanodine receptor", "EM"], ["myosin", "M"]],
  [["mitochondrion", "M"], ["myofibril", "M"], ["T-tubule", "EM"], ["sarcoplasmic reticulum", "E"], ["primary cilium", "F"]],
  [["cardiomyocyte", "EM"], ["pacemaker cell", "E"], ["endothelial cell", "F"], ["smooth muscle cell", "MF"], ["white blood cell", "F"]],
  [["cardiac muscle fibre", "EM"], ["Purkinje fibre", "E"], ["scar tissue", "EM"], ["endocardium", "F"], ["artery wall", "MF"]],
  [["SA node", "E"], ["AV node", "E"], ["mitral valve", "MF"], ["aortic valve", "MF"], ["coronary artery", "F"]],
  [["left atrium", "EF"], ["right atrium", "EF"], ["left ventricle", "MF"], ["right ventricle", "MF"], ["left ventricle", "MF"]],
  [["heart", "EMF"], ["heart", "EMF"], ["heart", "EMF"], ["heart", "EMF"], ["heart", "EMF"]],
  [["you!", "EMF"], ["you!", "EMF"], ["you!", "EMF"], ["you!", "EMF"], ["you!", "EMF"]],
];

export const SPECIALS = [
  ["twin", "Digital Twin"], ["twin", "Digital Twin"],
  ["drug", "hERG blocker"], ["drug", "sodium channel blocker"],
  ["arrhythmia", "Arrhythmia"], ["arrhythmia", "Arrhythmia"],
  ["heartbeat", "Heartbeat"], ["heartbeat", "Heartbeat"],
];

// What each special card does, in English and Spanish: js/i18n.js (rule.twin and so on)

// What the bots know (assumptions, as in the simulator)
export const LEVELS = { novice: [0.30, 0.15], middle: [0.55, 0.10], expert: [0.85, 0.05] };
export const EASY = new Set(["heart", "you!"]);
export const FAMILIAR = new Set(["left atrium", "right atrium", "left ventricle", "right ventricle", "cardiomyocyte", "white blood cell"]);

export function makeDeck() {
  const deck = [];
  let id = 0;
  ELEMENTS.forEach((row, rung) => row.forEach(([name, phys]) => deck.push({ id: id++, kind: "element", name, rung, phys })));
  SPECIALS.forEach(([kind, name]) => deck.push({ id: id++, kind, name, rung: kind === "drug" ? MOLECULE : null, phys: "" }));
  return deck;
}
