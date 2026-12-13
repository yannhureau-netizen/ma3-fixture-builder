// « Depuis un PDF » : l'appli ne lit pas le PDF elle-même. Elle donne une consigne à coller dans claude.ai
// avec la doc du fabricant ; la réponse est une fiche au format OFL, convertie par ofl.js.
// Champs ajoutés au format OFL : manufacturer, doubts, modes[].channelCount, capacité « gdtf ».

export const PDF_PROMPT = `Lis la charte DMX du projecteur dans le document joint et transforme-la en UN SEUL objet JSON au format Open Fixture Library (OFL). Réponds uniquement avec ce JSON, dans un bloc de code, sans texte autour. Si tu peux créer un fichier, donne plutôt un fichier .json.

RÈGLES
- N'invente rien. Si une valeur est illisible, ambiguë ou absente, fais au plus prudent et ajoute une phrase en français dans "doubts" (avec le mode et le numéro de canal).
- Reprends TOUS les modes DMX du document, chaque canal dans l'ordre exact des adresses. Attention aux cellules fusionnées et aux tableaux coupés entre deux colonnes ou deux pages.
- "channelCount" de chaque mode = le nombre de canaux ANNONCÉ par le document (pas celui que tu as compté). L'appli s'en sert pour repérer un oubli. Omets-le s'il n'est pas écrit.
- Canal réservé ou inutilisé : null dans la liste des canaux du mode.
- Noms et commentaires courts, en français. Noms de canaux uniques, sans point.

STRUCTURE
{
  "manufacturer": "Nom du fabricant",
  "name": "Nom du modèle",
  "shortName": "16 caractères max",
  "categories": ["Moving Head" | "Color Changer" | "Pixel Bar" | "Strobe" | "Blinder" | "Scanner" | "Other"],
  "doubts": [],
  "physical": { "dimensions": [largeur, hauteur, profondeur en mm], "weight": kg, "power": W, "bulb": { "type": "LED" }, "lens": { "degreesMinMax": [min, max] } },
  "wheels": { "Roue de couleurs": { "slots": [ { "type": "Open" }, { "type": "Color", "name": "Rouge", "colors": ["#ff0000"] } ] }, "Roue de gobos 1": { "slots": [ { "type": "Open" }, { "type": "Gobo", "name": "Points" } ] } },
  "availableChannels": {
    "Pan": { "fineChannelAliases": ["Pan fin"], "dmxValueResolution": "8bit", "defaultValue": 128, "capability": { "type": "Pan", "angleStart": "0deg", "angleEnd": "540deg" } },
    "Shutter": { "defaultValue": 32, "capabilities": [ { "dmxRange": [0, 31], "type": "ShutterStrobe", "shutterEffect": "Closed" }, { "dmxRange": [32, 255], "type": "ShutterStrobe", "shutterEffect": "Open" } ] }
  },
  "modes": [ { "name": "Standard", "channelCount": 4, "channels": ["Pan", "Pan fin", null, "Shutter"] } ]
}
Omets "physical" (ou une de ses parties) et "wheels" si le document ne les donne pas.

CANAUX
- Toutes les valeurs DMX et "defaultValue" sont de 0 à 255. Mets "dmxValueResolution": "8bit" sur chaque canal.
- Canal 16 bits : un seul canal, avec le nom de son canal fin dans "fineChannelAliases". Le canal fin n'a pas de définition à lui, mais il figure dans les modes.
- Une seule fonction de 0 à 255 : "capability". Sinon "capabilities", avec des "dmxRange" qui couvrent 0 à 255 sans trou ni chevauchement ("type": "NoFunction" pour les plages réservées).
- "comment" est le nom affiché : mets-le sur chaque plage dès qu'un canal en a plusieurs.

TYPES DE CAPACITÉ (aucun autre)
Intensity · ColorIntensity ("color": Red, Green, Blue, White, Warm White, Cold White, Amber, UV, Lime, Cyan, Magenta, Yellow) · ColorPreset ("colors": ["#rrggbb"]) · ColorTemperature ("colorTemperatureStart": "8000K", "colorTemperatureEnd": "2500K") · Pan et Tilt (angleStart, angleEnd) · PanContinuous et TiltContinuous (speedStart, speedEnd) · PanTiltSpeed · ShutterStrobe ("shutterEffect": Open, Closed, Strobe, Pulse, RampUp, RampDown, RampUpDown, Lightning, Burst ; speedStart, speedEnd ; "randomTiming": true si aléatoire) · WheelSlot ("wheel": nom de la roue, "slotNumber": 1 = première fente, 1.5 = entre deux) · WheelShake (wheel, slotNumber) · WheelRotation (wheel, speedStart, speedEnd) · WheelSlotRotation (wheel ; angleStart et angleEnd pour un index, ou speedStart et speedEnd pour une rotation) · Prism · PrismRotation · Zoom (angleStart, angleEnd) · Focus · Iris · Frost · Effect ("effectName") · EffectSpeed · EffectParameter · Maintenance (reset, lampe) · NoFunction · Generic
Vitesses : "stop", "slow CW", "fast CCW", "10rpm", ou "1Hz" pour un strobe ("slow" et "fast" si non chiffré).
Pour ces fonctions, utilise Generic avec "gdtf" : Tint (vert/magenta), CTO, CTB, Fans, DimmerCurve, FixtureGlobalReset, LampControl. Exemple : { "type": "Generic", "gdtf": "Tint" }.

PIXELS ET ZONES PILOTÉES SÉPARÉMENT (seulement s'il y en a)
- "matrix": { "pixelKeys": [[["1","2","3"],["6","5","4"]]] } : un tableau par plan, puis par rangée vue de face, de haut en bas et de gauche à droite, avec les numéros du dessin. null = emplacement vide. Zones superposées ou concentriques : un plan par zone, ex. [[["Anneau"]],[["Fond"]]].
- "templateChannels": { "Rouge $pixelKey": { "capability": { "type": "ColorIntensity", "color": "Red" } } } : un modèle de canal par fonction répétée.
- Dans les modes, écris les noms développés dans l'ordre des adresses : "Rouge 1", "Vert 1"…
- Les fonctions qui agissent sur tout le projecteur restent dans "availableChannels".

CANAL DONT LA FONCTION DÉPEND D'UN AUTRE CANAL
Chaque capacité du canal qui commande porte "switchChannels": { "Nom dans le mode": "Canal de availableChannels" }, et le mode utilise "Nom dans le mode".

Avant de répondre, recompte les canaux de chaque mode et compare au document.`;

// Réponse collée (avec ou sans bloc de code et texte autour) -> objet JSON
export function parseReply(text) {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('aucune fiche JSON dans ce texte, copie toute la réponse de Claude');
  try {
    return JSON.parse(text.slice(a, b + 1));
  } catch {
    throw new Error('la réponse est incomplète ou abîmée : recopie-la en entier, ou demande à Claude de la redonner dans un fichier .json');
  }
}
