/**
 * Bendras maršrutų klaidų apdorojimas (DRY).
 *
 * Anksčiau kiekvienas maršrutas turėjo tą patį try/catch bloką:
 * console.error(err) + res.status(500)... Dabar ši logika yra vienoje vietoje.
 * Įvesties tikrinimas lieka maršrute PRIEŠ šią funkciją, todėl elgesys
 * (kas grąžinama 400, o kas 500) nepasikeitė.
 */
async function runOrRespond(res, respondWithError, action) {
  try {
    await action();
  } catch (err) {
    console.error(err);
    respondWithError(res);
  }
}

/** Sukuria klaidos atsakiklį, kuris grąžina 500 su tekstu. */
const textError = (message) => (res) => res.status(500).send(message);

/** Sukuria klaidos atsakiklį, kuris grąžina 500 su JSON { success: false, message }. */
const jsonError = (message) => (res) => res.status(500).json({ success: false, message });

module.exports = { runOrRespond, textError, jsonError };
