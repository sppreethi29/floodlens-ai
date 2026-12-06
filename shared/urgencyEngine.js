/**
 * Deterministic rule-based urgency assessment for FloodLens.
 * Evaluates both raw user-reported text and AI-extracted structured fields
 * using transparent, auditable rules — separate from AI confidence.
 */

const CRITICAL_RULES = [
  {
    id: 'CRIT_LIFE_SAFETY_HAZARD',
    label: 'Immediate life-safety hazard',
    pattern:
      /\b(live wire|downed (?:power ?line|wire)|power ?line(?:s)? down|electrocution|sparking|transformer|gas leak|smell(?:s|ing)? gas|structural collapse|building collapse|roof collapse|wall collapsed|swept away|drowning|submerged (?:car|vehicle|home)|on fire|electrical fire)\b/i,
    reason: 'Report indicates an acute life-safety hazard (electrical, gas, collapse, or submersion).'
  },
  {
    id: 'CRIT_ENTRAPMENT_OR_RISING_WATER',
    label: 'Entrapment or rapid indoor inundation',
    pattern:
      /\b(trapped|stranded|stuck (?:on|in)|on the roof|rooftop|in the attic|cannot get out|can'?t get out|blocked exit|water rising fast|rapidly rising|rising rapidly|chest[- ]deep|neck[- ]deep|waist[- ]deep|water inside (?:the )?(?:house|home|apartment|building)|flash flood)\b/i,
    reason: 'Occupants appear trapped/stranded or facing rapidly rising floodwater.'
  },
  {
    id: 'CRIT_MEDICAL_EMERGENCY',
    label: 'Acute medical distress or life-support dependency',
    pattern:
      /\b(unconscious|not breathing|cardiac|chest pain|severe bleeding|hypothermia|medical emergency|injured|need(?:s)? oxygen|oxygen tank|ventilator|dialysis|life support)\b/i,
    reason: 'Report mentions acute medical distress or critical medical equipment dependency.'
  }
];

const ELEVATED_RULES = [
  {
    id: 'ELEV_VULNERABLE_POPULATION',
    label: 'Vulnerable individuals or special assistance needed',
    pattern:
      /\b(elderly|senior|infant|baby|toddler|children|pregnant|wheelchair|mobility|disabled|bedridden|insulin|medication|hearing impaired|non[- ]?verbal)\b/i,
    reason: 'Vulnerable individuals or mobility/medical assistance needs are referenced.'
  },
  {
    id: 'ELEV_ACCESS_OR_INFRASTRUCTURE',
    label: 'Roadway closure, isolation, or utility disruption',
    pattern:
      /\b(road(?:way)? (?:closed|flooded|submerged|impassable|washed out)|bridge (?:out|flooded|damaged)|isolated|cut off|power outage|no power|blackout|basement flooded|evacuat(?:e|ing|ion))\b/i,
    reason: 'Significant access blockage, isolation, or utility/property flooding reported.'
  }
];

const CRITICAL_AI_HINTS =
  /\b(trapped|stranded|rooftop|attic|swift[- ]water|boat rescue|electrocution|live wire|power line|gas leak|collapse|drowning|submerged|unconscious|hypothermia|life[- ]threatening|immediate evacuation)\b/i;

function normalizeTextList(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => String(item || '').trim()).filter(Boolean);
}

function stripNegatedHazards(text) {
  return String(text || '').replace(
    /\b(?:no|not|nobody|no one|none|neither|without)\b(?:\s+(?:is|are|was|were|one|people|person|anyone|anybody|reports?\s+of|signs?\s+of))*\s+(?:trapped|stranded|injured|injuries|hurt|bleeding|unconscious|drowning|collapsed|collapse|gas\s+leaks?|live\s+wires?|downed\s+(?:power\s*)?lines?|power\s*lines?\s+down|electrocution|sparking|fire)(?:\s*(?:,|or|and|nor)\s*(?:trapped|stranded|injured|injuries|hurt|bleeding|unconscious|drowning|collapsed|collapse|gas\s+leaks?|live\s+wires?|power\s*lines?|electrocution|sparking|fire))*/gi,
    ' '
  );
}

/**
 * Computes a deterministic rule-based urgency level ('critical' | 'elevated' | 'routine').
 *
 * @param {object} params
 * @param {string} params.reportText
 * @param {object} params.analysis
 * @returns {object} Rule-based urgency assessment result
 */
export function assessUrgency({ reportText = '', analysis = {} } = {}) {
  const rawText = stripNegatedHazards(reportText);
  const immediateDangers = normalizeTextList(analysis.immediateDangers);
  const specialAssistance = normalizeTextList(analysis.specialAssistanceRequired);
  const resourcesRequired = normalizeTextList(analysis.resourcesRequired);
  const vulnerableGroups = normalizeTextList(analysis.peopleAffected?.vulnerableGroups);
  const aiCombinedText = [
    analysis.incidentType || '',
    analysis.peopleAffected?.summary || '',
    ...immediateDangers,
    ...specialAssistance,
    ...resourcesRequired,
    ...vulnerableGroups
  ].join(' | ');

  const rulesTriggered = [];
  let score = 10; // Baseline score for any submitted incident report

  for (const rule of CRITICAL_RULES) {
    if (rule.pattern.test(rawText)) {
      rulesTriggered.push({
        id: rule.id,
        severity: 'critical',
        label: rule.label,
        reason: rule.reason,
        source: 'user_text'
      });
      score += 45;
    }
  }

  if (CRITICAL_AI_HINTS.test(aiCombinedText)) {
    rulesTriggered.push({
      id: 'CRIT_AI_STRUCTURED_HAZARD',
      severity: 'critical',
      label: 'Critical rescue or hazard indicators extracted',
      reason:
        'Structured hazard, entrapment, or specialized swift-water/medical rescue indicators were extracted.',
      source: 'ai_extracted'
    });
    score += 40;
  }

  for (const rule of ELEVATED_RULES) {
    if (rule.pattern.test(rawText)) {
      rulesTriggered.push({
        id: rule.id,
        severity: 'elevated',
        label: rule.label,
        reason: rule.reason,
        source: 'user_text'
      });
      score += 22;
    }
  }

  if (specialAssistance.length > 0 || vulnerableGroups.length > 0) {
    rulesTriggered.push({
      id: 'ELEV_SPECIAL_ASSISTANCE_REQUIRED',
      severity: 'elevated',
      label: 'Special assistance or vulnerable group flagged',
      reason: `Special assistance/vulnerable factors present (${[
        ...specialAssistance,
        ...vulnerableGroups
      ]
        .slice(0, 3)
        .join(', ')}).`,
      source: 'ai_extracted'
    });
    score += 20;
  }

  if (immediateDangers.length > 0) {
    rulesTriggered.push({
      id: 'ELEV_IMMEDIATE_DANGERS_LISTED',
      severity: 'elevated',
      label: 'Immediate dangers identified',
      reason: `${immediateDangers.length} immediate danger indicator(s) identified for review.`,
      source: 'ai_extracted'
    });
    score += Math.min(30, immediateDangers.length * 15);
  }

  const countNum = Number.parseInt(String(analysis.peopleAffected?.countEstimate || ''), 10);
  if (Number.isFinite(countNum) && countNum >= 3) {
    rulesTriggered.push({
      id: 'ELEV_MULTIPLE_PEOPLE',
      severity: 'elevated',
      label: 'Multiple people potentially affected',
      reason: `Estimated ${countNum} or more people referenced in the report.`,
      source: 'ai_extracted'
    });
    score += 15;
  }

  if (!analysis.location?.supplied && immediateDangers.length > 0) {
    rulesTriggered.push({
      id: 'ELEV_MISSING_LOCATION_WITH_HAZARD',
      severity: 'elevated',
      label: 'Hazard reported without location',
      reason:
        'Potential hazard reported without a supplied location; follow-up clarification is needed.',
      source: 'ai_extracted'
    });
    score += 10;
  }

  const hasCritical = rulesTriggered.some((r) => r.severity === 'critical');
  const hasElevated = rulesTriggered.some((r) => r.severity === 'elevated');

  let level = 'routine';
  let label = 'Routine / Monitor';
  let colorToken = 'green';
  let finalScore;

  if (hasCritical) {
    level = 'critical';
    label = 'Critical Urgency';
    colorToken = 'red';
    finalScore = Math.max(75, Math.min(100, score));
  } else if (hasElevated) {
    level = 'elevated';
    label = 'Elevated Urgency';
    colorToken = 'orange';
    finalScore = Math.max(30, Math.min(65, score));
  } else {
    finalScore = Math.min(25, score);
    rulesTriggered.push({
      id: 'ROUT_NO_ACUTE_TRIGGERS',
      severity: 'routine',
      label: 'No acute life-safety triggers matched',
      reason:
        'No entrapment, severe medical distress, or acute infrastructure collapse keywords were triggered.',
      source: 'user_text'
    });
  }

  return {
    level,
    label,
    colorToken,
    score: finalScore,
    rulesTriggered,
    methodologyNote:
      'Rule-based assessment is deterministic (based on report keywords and extracted hazard indicators) and does not replace emergency dispatch triage.'
  };
}
