// Inputs must come from trusted application code. The raised score is a floor.
function decide(base, signals, fallback) {
  let decision = base.decision, kind = base.kind;
  const reasons = [...base.reasons];
  const levels = ["ALLOW", "REVIEW", "BLOCK"];
  if (!levels.includes(decision) || !Number.isFinite(base.riskScore))
    throw Error("INVALID_POLICY");
  for (const [level, label, reason] of signals) {
    if (!levels.includes(level)) throw Error("INVALID_SIGNAL");
    if (decision !== "BLOCK" && level !== "ALLOW") {
      decision = level;
      kind = label;
    }
    reasons.push(reason);
  }
  if (!reasons.length) reasons.push(fallback);
  const riskScore = Math.max(base.riskScore, {ALLOW:0, REVIEW:30, BLOCK:70}[decision]);
  return {decision, kind, reasons, riskScore};
}

// Call inside a locked transaction after authenticating the reviewer.
function checkReview({status, requester, reviewer, approve}) {
  if (status !== "PENDING") throw Error("REQUEST_ALREADY_REVIEWED");
  if (approve && (!requester || !reviewer || String(requester) === String(reviewer)))
    throw Error("STALE_REQUEST");
}
module.exports = {decide, checkReview};
