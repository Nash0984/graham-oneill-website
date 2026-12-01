/* Plain Language Glossary v3 engine for Node.js and the browser.
 * Reads the normalized v3 schema tables (jurisdictions, entries, bindings, parameters)
 * and the shared rules in lint_spec.json. Every function here has a strict parity twin
 * in plain_language_glossary_v3.py.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.GlossaryEngineV3 = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const WORD_RX = /(?:[\p{L}\p{N}]|')+/gu;
  const SENTENCE_END_RX = /[.!?]+["')\]]*(?=[ \t\r\n\f\v]|$)|\n/g;
  const ABBR_PREV_RX = /[A-Za-z0-9.]/;
  const ES_LETTERS_RX = /[^a-z\u00f1\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc]/g;
  const ES_SILENT_U_RX = /(?<=[gq])u(?=[ei\u00e9\u00ed])/g;
  const ES_GROUPS_RX = /[iu\u00fc][aeo\u00e1\u00e9\u00f3]|[aeo\u00e1\u00e9\u00f3][iu\u00fc]|[iu\u00fc][iu\u00fc]|[aeiou\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc]/g;
  const QUOTED_RX = /"[^"]*"/g;
  const SEVERITY_RANK = { error: 0, warning: 1, info: 2 };

    const PLACEHOLDER_RX = /\{([a-z0-9_]+)\}/g;

function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function buildEscapedPattern(termText, caseSensitive, globalFlag) {
    const esc = escapeRegex(String(termText || "").trim());
    let flags = caseSensitive ? "" : "i";
    if (globalFlag) flags += "g";
    return new RegExp("(?<![A-Za-z0-9_])" + esc + "(?![A-Za-z0-9_])", flags);
  }

  function normalizeText(text) {
    return String(text == null ? "" : text).normalize("NFC");
  }

  const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December"];

  // Writes an ISO date as 'July 31, 2026'. Anything else comes back unchanged.
  function formatPlainDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!m || parseInt(m[2], 10) < 1 || parseInt(m[2], 10) > 12) return String(iso);
    return MONTH_NAMES[parseInt(m[2], 10) - 1] + " " + parseInt(m[3], 10) + ", " + m[1];
  }

  // Rounds to 2 places, half up, with the same float steps as Python round_half_up_2().
  function round2(val) {
    return Math.floor(val * 100 + 0.5) / 100;
  }

  function isUpperToken(tok) {
    return tok === tok.toUpperCase() && /[A-Za-z]/.test(tok);
  }

  function splitSentenceSpans(text, spec) {
    const abbreviations = spec.sentence_abbreviations || [];
    const cuts = [];
    SENTENCE_END_RX.lastIndex = 0;
    let m;
    while ((m = SENTENCE_END_RX.exec(text)) !== null) {
      const end = m.index + m[0].length;
      if (m[0] === ".") {
        const prefix = text.slice(0, end);
        let isAbbr = false;
        for (let i = 0; i < abbreviations.length; i++) {
          const abbr = abbreviations[i];
          if (prefix.endsWith(abbr)) {
            const start = end - abbr.length;
            if (start === 0 || !ABBR_PREV_RX.test(text.charAt(start - 1))) {
              isAbbr = true;
              break;
            }
          }
        }
        if (isAbbr) continue;
      }
      cuts.push(end);
    }
    cuts.push(text.length);
    const spans = [];
    let start = 0;
    cuts.forEach(function (cut) {
      const seg = text.slice(start, cut);
      const lead = seg.length - seg.replace(/^\s+/, "").length;
      const trail = seg.replace(/\s+$/, "").length;
      WORD_RX.lastIndex = 0;
      if (trail > lead && WORD_RX.test(seg)) spans.push([start + lead, start + trail]);
      WORD_RX.lastIndex = 0;
      start = cut;
    });
    return spans;
  }

  function countSyllablesEn(word, overrides) {
    const cleaned = String(word || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!cleaned) return 0;
    if (Object.prototype.hasOwnProperty.call(overrides, cleaned)) return overrides[cleaned];
    if (cleaned.length <= 3) return 1;
    const stem = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
    const groups = stem.match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups ? groups.length : 1);
  }

  // Counts Spanish syllables. Accented i and u break a diphthong; n with tilde is a consonant;
  // the u in que, qui, gue, and gui is silent.
  function countSyllablesEs(word) {
    const cleaned = String(word || "").toLowerCase().replace(ES_LETTERS_RX, "").replace(ES_SILENT_U_RX, "");
    if (!cleaned) return 0;
    const groups = cleaned.match(ES_GROUPS_RX);
    return Math.max(1, groups ? groups.length : 1);
  }

  function computeReadabilityV3(text, lang, spec) {
    const s = normalizeText(text);
    const isEs = String(lang || "en").toLowerCase().indexOf("es") === 0;
    const words = s.match(WORD_RX) || [];
    const sentences = splitSentenceSpans(s, spec);
    if (words.length === 0) {
      return {
        language: isEs ? "es" : "en",
        target_applies: true,
        words: 0,
        sentences: 0,
        syllables: 0,
        avg_sentence_words: 0.0,
        score: isEs ? 100.0 : 0.0,
        meets_plain_target: true
      };
    }
    const nSent = Math.max(1, sentences.length);
    const nWords = words.length;
    const overrides = spec.syllable_overrides_en || {};
    const syllables = words.reduce(function (acc, w) {
      return acc + (isEs ? countSyllablesEs(w) : countSyllablesEn(w, overrides));
    }, 0);
    const asl = nWords / nSent;
    const asw = syllables / nWords;
    let score;
    let meets;
    if (isEs) {
      const cfg = spec.readability_targets.es;
      score = round2(cfg.intercept - cfg.asw_weight * asw - cfg.asl_weight * asl);
      meets = score >= cfg.min_score && asl <= cfg.max_avg_sentence_words;
    } else {
      const cfg = spec.readability_targets.en;
      const raw = cfg.asl_weight * asl + cfg.asw_weight * asw + cfg.intercept;
      score = round2(Math.max(0, raw));
      meets = score <= cfg.max_grade && asl <= cfg.max_avg_sentence_words;
    }
    return {
      language: isEs ? "es" : "en",
      target_applies: true,
      words: nWords,
      sentences: nSent,
      syllables: syllables,
      avg_sentence_words: round2(asl),
      score: score,
      meets_plain_target: meets
    };
  }

  // Matches the legal terms of art in lint_spec.json, such as 'termination of parental rights'.
  // The checker does not flag words inside them, and the fix button does not change them.
  function termsOfArtRx(spec, globalFlag) {
    const terms = spec.terms_of_art || [];
    if (!terms.length) return new RegExp("(?!)", globalFlag ? "g" : "");
    const alts = terms.map(escapeRegex).join("|");
    return new RegExp("(?<![A-Za-z0-9_])(?:" + alts + ")(?![A-Za-z0-9_])", globalFlag ? "gi" : "i");
  }

  // Builds the pattern for one safe word swap. Group 1 holds the words before the match: a required phrase from
  // only_after (such as 'benefits will' before 'be terminated'), or an optional word from skip_after that turns the
  // swap off. Group 2 holds the matched words. only_before is what must follow (such as a benefit as the object of
  // 'terminate', so 'terminated you' is never changed). negative_lookahead (a different sense, such as 'furnished
  // apartment') and skip_before (a swap that would break the grammar, such as 'furnish you with') turn the swap off
  // by what follows.
  function substitutionRx(item) {
    const esc = escapeRegex(item.from);
    const neg = ["negative_lookahead", "skip_before"].map(function (k) { return item[k] ? "(?!" + item[k] + ")" : ""; }).join("");
    const need = item.only_before ? "(?=" + item.only_before + ")" : "";
    let before = "()";
    if (item.only_after) before = "((?:" + item.only_after + ")\\s+)";
    else if (item.skip_after) before = "((?:" + item.skip_after + ")\\s+)?";
    return new RegExp("(?<![A-Za-z0-9_])" + before + "(" + esc + ")(?![A-Za-z0-9_])" + neg + need, "gi");
  }

  // Blanks quoted text, citations, and legal terms of art with spaces, so offsets stay the same.
  function protectedBlanked(text, spec) {
    const blank = function (m) { return " ".repeat(m.length); };
    return text.replace(QUOTED_RX, blank)
      .replace(new RegExp(spec.preservation_patterns.citation, "g"), blank)
      .replace(termsOfArtRx(spec, true), blank);
  }

  // Lists the safe word swaps the fix button will make, in text order. Swaps run in lint_spec.json order, and a
  // later swap never overlaps an earlier one.
  function findSwaps(text, spec, language) {
    const working = normalizeText(text);
    const masked = protectedBlanked(working, spec);
    const isEs = String(language || "en").toLowerCase().indexOf("es") === 0;
    const taken = [];
    ((isEs ? spec.inflected_substitutions_es : spec.inflected_substitutions) || []).forEach(function (item) {
      const rx = substitutionRx(item);
      const skipPrefix = !item.only_after;
      let m;
      while ((m = rx.exec(masked)) !== null) {
        if (m[0].length === 0) { rx.lastIndex += 1; continue; }
        // A word in skip_after just before the match means the swap would change the meaning or break the grammar.
        if (skipPrefix && m[1]) continue;
        const start = m.index + (m[1] || "").length;
        const end = start + m[2].length;
        if (taken.some(function (t) { return start < t.end && t.start < end; })) continue;
        const orig = working.slice(start, end);
        const target = item.to;
        let out;
        if (isUpperToken(orig)) out = target.toUpperCase();
        else if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) out = target.charAt(0).toUpperCase() + target.slice(1);
        else out = target;
        taken.push({ start: start, end: end, matched: orig, replacement: out });
      }
    });
    return taken.sort(function (a, b) { return a.start - b.start; });
  }

  // Applies the safe word swaps in lint_spec.json for the language. Quoted text, citations, and terms of art stay.
  function applyInflectedRewrites(text, spec, language) {
    let working = normalizeText(text);
    const swaps = findSwaps(working, spec, language);
    for (let i = swaps.length - 1; i >= 0; i--) {
      working = working.slice(0, swaps[i].start) + swaps[i].replacement + working.slice(swaps[i].end);
    }
    return { rewritten_text: working, replacement_count: swaps.length };
  }

  function uniqueSorted(list) {
    return Array.from(new Set(list)).sort();
  }

  // Finds citations, then dates, then numbers. Each found item is masked before the next search.
  function extractPreservedTokens(text, spec) {
    const pats = spec.preservation_patterns;
    let working = normalizeText(text);
    const out = {};
    [["citations", "citation"], ["dates", "date"], ["numbers", "number"]].forEach(function (pair) {
      const rx = new RegExp(pats[pair[1]], "g");
      out[pair[0]] = uniqueSorted(working.match(rx) || []);
      working = working.replace(rx, function (m) { return " ".repeat(m.length); });
    });
    return out;
  }

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const DATE_WORDS_RX = /^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/;
  const DATE_ISO_RX = /^(\d{4})-(\d{2})-(\d{2})$/;
  const DATE_SLASH_RX = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/;

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  // Puts a citation, date, or number in one form, so a change of format alone is not reported as a dropped fact.
  function normalizePreserved(group, value) {
    const v = String(value).trim().replace(/\s+/g, " ");
    if (group === "citations") return v.replace(/C\.F\.R\./g, "CFR").split("Section ").join("");
    if (group === "numbers") {
      const body = v.charAt(0) === "$" ? v.replace(".", "") : v;
      if (/[-() .]/.test(body) && v.replace(/\D/g, "").length >= 10) return v.replace(/\D/g, "");
      return v.split(",").join("");
    }
    if (group === "dates") {
      let year = null;
      let month = null;
      let day = null;
      let m = DATE_WORDS_RX.exec(v);
      if (m && Object.prototype.hasOwnProperty.call(MONTHS, m[1].slice(0, 3).toLowerCase())) {
        month = MONTHS[m[1].slice(0, 3).toLowerCase()];
        day = parseInt(m[2], 10);
        year = m[3] || null;
      }
      if (month === null) {
        m = DATE_ISO_RX.exec(v);
        if (m) { year = m[1]; month = parseInt(m[2], 10); day = parseInt(m[3], 10); }
      }
      if (month === null) {
        m = DATE_SLASH_RX.exec(v);
        if (m) {
          month = parseInt(m[1], 10);
          day = parseInt(m[2], 10);
          year = m[3] || null;
          if (year && year.length === 2) year = "20" + year;
        }
      }
      if (month === null) return v;
      const md = pad2(month) + "-" + pad2(day);
      return year ? String(parseInt(year, 10)).padStart(4, "0") + "-" + md : md;
    }
    return v;
  }

  function blankQuotes(text) {
    return text.replace(QUOTED_RX, function (m) { return " ".repeat(m.length); });
  }

    function formatCurrency(amount) {
    const num = Number(amount);
    const abs = Math.abs(num);
    const sign = num < 0 ? "-" : "";
    if (Math.floor(abs) !== abs) {
      const whole = Math.floor(abs);
      const cents = Math.round((abs - whole) * 100);
      return sign + "$" + whole.toLocaleString("en-US") + "." + (cents < 10 ? "0" + cents : String(cents));
    }
    return sign + "$" + Math.round(abs).toLocaleString("en-US");
  }

  function formatHouseholdSchedule(valuesBySize, perAdded) {
    const sizes = Object.keys(valuesBySize || {}).sort(function (a, b) { return Number(a) - Number(b); });
    const parts = sizes.map(function (k) {
      return k + (k === "1" ? " person " : " people ") + formatCurrency(valuesBySize[k]);
    });
    if (perAdded !== undefined && perAdded !== null) {
      parts.push("each added person " + formatCurrency(perAdded));
    }
    return parts.join("; ");
  }

  function renderTemplateString(template, ctx) {
    return String(template || "").replace(PLACEHOLDER_RX, function (_, key) {
      if (!Object.prototype.hasOwnProperty.call(ctx, key)) {
        throw new Error("Missing template placeholder '" + key + "'");
      }
      return String(ctx[key]);
    });
  }

  
  function createRepository(bundle) {
    const jurisdictionsByCode = {};
    const entriesById = {};
    const bindingsByEntry = {};
    const replacementsIndex = {};
    const paramsByKey = {};

    (bundle.jurisdictions || []).forEach(function (j) { jurisdictionsByCode[j.jurisdiction_code] = j; });
    (bundle.entries || []).forEach(function (e) {
      entriesById[e.entry_id] = e;
      if (e.replaces_entry_id) {
        const k = e.replaces_entry_id + "::" + e.jurisdiction_code;
        if (!replacementsIndex[k]) replacementsIndex[k] = [];
        replacementsIndex[k].push(e);
      }
    });
    (bundle.bindings || []).forEach(function (b) {
      if (!bindingsByEntry[b.entry_id]) bindingsByEntry[b.entry_id] = [];
      bindingsByEntry[b.entry_id].push(b);
    });
    (bundle.parameters || []).forEach(function (p) { paramsByKey[p.param_key] = p; });

    const repoObj = {
      jurisdictions: bundle.jurisdictions || [],
      entries: bundle.entries || [],
      bindings: bundle.bindings || [],
      parameters: bundle.parameters || [],
      lint_spec: bundle.lint_spec,
      manifest: bundle.manifest,
      jurisdictionsByCode: jurisdictionsByCode,
      entriesById: entriesById,
      bindingsByEntry: bindingsByEntry,
      replacementsIndex: replacementsIndex,
      paramsByKey: paramsByKey,

      resolveEntry: function (entryId, jurisdictionCode) {
        const jCode = jurisdictionCode || "US";
        const entry = entriesById[entryId];
        if (!entry) throw new Error("Unknown entry_id: " + entryId);
        if (entry.verification_status !== "verified") {
          const b0 = (bindingsByEntry[entryId] || [])[0];
          return {
            status: "blocked_unverified",
            entry_id: entryId,
            jurisdiction_code: jCode,
            error: "Fail-closed: " + entry.term + " is unverified",
            authority_citation: b0 ? b0.citation_label : "",
            authority_url: b0 ? b0.authority_url : ""
          };
        }
        const reps = replacementsIndex[entryId + "::" + jCode] || [];
        for (let i = 0; i < reps.length; i++) {
          if (reps[i].verification_status !== "verified") {
            const rb0 = (bindingsByEntry[reps[i].entry_id] || [])[0];
            return {
              status: "blocked_unverified",
              entry_id: reps[i].entry_id,
              replaces_entry_id: entryId,
              jurisdiction_code: jCode,
              error: "Fail-closed: " + reps[i].term + " is unverified",
              authority_citation: rb0 ? rb0.citation_label : "",
              authority_url: rb0 ? rb0.authority_url : ""
            };
          }
        }
        if ((entry.not_used_in || []).indexOf(jCode) !== -1 && reps.length === 0) {
          return {
            status: "not_used_in_jurisdiction",
            entry_id: entryId,
            jurisdiction_code: jCode,
            error: entry.term + " is not used in " + jCode
          };
        }
        const target = reps.length > 0 ? reps[0] : entry;
        return {
          status: "verified",
          entry_id: target.entry_id,
          requested_entry_id: entryId,
          replaces_entry_id: target.replaces_entry_id || null,
          jurisdiction_code: jCode,
          term: target.term,
          display_program_name: target.jurisdiction_code !== "US" ? target.term : target.canonical_domain,
          resident_plain_term: target.resident_plain_term,
          resident_definition: target.resident_definition,
          resident_example: target.resident_example,
          local_entry_applied: target.entry_id !== entryId ? target : null,
          bindings: bindingsByEntry[target.entry_id] || []
        };
      },

      resolveParameter: function (paramKey, jurisdictionCode, asOf, householdSize) {
        const hh = householdSize || 1;
        const slot = paramsByKey[paramKey];
        if (!slot) return { status: "blocked_unverified", param_key: paramKey, error: "Unknown parameter '" + paramKey + "'" };

        const records = slot.records || [];
        for (let i = 0; i < records.length; i++) {
          const rec = records[i];
          if (rec.jurisdiction_group.indexOf(jurisdictionCode) === -1) continue;
          if (!(rec.effective_from <= asOf && asOf <= rec.effective_to)) continue;
          if (rec.verification_status !== "verified") {
            return {
              status: "blocked_unverified",
              out_of_window: false,
              param_key: paramKey,
              jurisdiction_code: jurisdictionCode,
              as_of: asOf,
              error: rec.fail_closed_reason || "Parameter unverified for jurisdiction",
              authority_citation: slot.authority_citation,
              authority_url: slot.authority_url
            };
          }
          const depValues = {};
          const deps = slot.depends_on || [];
          for (let d = 0; d < deps.length; d++) {
            const depRes = repoObj.resolveParameter(deps[d], jurisdictionCode, asOf, hh);
            if (depRes.status !== "verified") {
              return {
                status: "blocked_unverified",
                out_of_window: false,
                param_key: paramKey,
                jurisdiction_code: jurisdictionCode,
                as_of: asOf,
                error: "Fail-closed: dependency '" + deps[d] + "' is unverified for " + jurisdictionCode + " on " + asOf,
                authority_citation: slot.authority_citation,
                authority_url: slot.authority_url
              };
            }
            depValues[deps[d]] = depRes;
          }

          const ctx = {
            effective_from_plain: formatPlainDate(rec.effective_from),
            effective_to_plain: formatPlainDate(rec.effective_to)
          };
          if (Object.prototype.hasOwnProperty.call(rec, "guideline_year")) ctx.guideline_year = rec.guideline_year;
          if (Object.prototype.hasOwnProperty.call(rec, "scope_name")) ctx.scope_name = rec.scope_name;

          let valOut;
          if (rec.values_by_household_size) {
            const k = String(hh);
            if (!Object.prototype.hasOwnProperty.call(rec.values_by_household_size, k)) {
              return { status: "blocked_unverified", param_key: paramKey, error: "Household size " + hh + " not in verified lookup table" };
            }
            valOut = rec.values_by_household_size[k];
            ctx.household_schedule = formatHouseholdSchedule(rec.values_by_household_size, rec.per_added_person);
          } else {
            valOut = rec.value;
            if (valOut && typeof valOut === "object" && !Array.isArray(valOut)) {
              Object.keys(valOut).forEach(function (vk) {
                ctx[vk] = valOut[vk];
                if (typeof valOut[vk] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valOut[vk])) {
                  ctx[vk + "_plain"] = formatPlainDate(valOut[vk]);
                }
              });
            } else {
              ctx.value = valOut;
              if (typeof valOut === "number") ctx.value_currency = formatCurrency(valOut);
            }
          }

          if (slot.value_kind === "renewal_schedule") {
            ctx.renewal_text = renderTemplateString(slot.render_variants[rec.variant], ctx);
          } else if (slot.value_kind === "hours_and_wage_product") {
            const minWage = Number(depValues["flsa.minimum_wage_hourly"].value);
            const hrs = Number(valOut.hours);
            const floorVal = round2(minWage * hrs);
            const floorNum = Math.floor(floorVal) === floorVal ? Math.trunc(floorVal) : floorVal;
            ctx.min_wage_currency = formatCurrency(minWage);
            ctx.monthly_wage_floor_currency = formatCurrency(floorNum);
            valOut = Object.assign({}, valOut, {
              federal_minimum_wage_hourly: minWage,
              monthly_wage_floor: floorNum
            });
          }

          const rendered = renderTemplateString(slot.render_template, ctx);
          const cardNote = slot.card_note_template ? renderTemplateString(slot.card_note_template, ctx) : "";

          const result = {
            status: "verified",
            param_key: paramKey,
            jurisdiction_code: jurisdictionCode,
            as_of: asOf,
            unit: slot.unit,
            value: valOut,
            rendered_text: rendered,
            card_note: cardNote,
            effective_from: rec.effective_from,
            effective_to: rec.effective_to,
            effective_from_plain: ctx.effective_from_plain,
            date_label: rec.date_label || "in effect since",
            authority_citation: slot.authority_citation,
            authority_url: slot.authority_url
          };
          if (Object.prototype.hasOwnProperty.call(rec, "per_added_person")) result.per_added_person = rec.per_added_person;
          if (rec.values_by_household_size) {
            result.household_size = hh;
            result.values_by_household_size = rec.values_by_household_size;
          }
          return result;
        }

        const coveredAny = records.some(function (r) {
          return r.jurisdiction_group.indexOf(jurisdictionCode) !== -1 && r.verification_status === "verified";
        });
        let fallbackNote = "";
        if (slot.card_note_template) {
          const ver = records.filter(function (r) { return r.verification_status === "verified"; });
          if (ver.length > 0) {
            fallbackNote = renderTemplateString(slot.card_note_template, {
              guideline_year: ver[0].guideline_year || "",
              effective_from_plain: formatPlainDate(ver[0].effective_from),
              effective_to_plain: formatPlainDate(ver[0].effective_to)
            });
          }
        }
        return {
          status: "blocked_unverified",
          out_of_window: Boolean(coveredAny),
          param_key: paramKey,
          jurisdiction_code: jurisdictionCode,
          as_of: asOf,
          card_note: fallbackNote,
          error: "Fail-closed: no verified parameter record covers " + jurisdictionCode + " on " + asOf,
          authority_citation: slot.authority_citation,
          authority_url: slot.authority_url
        };
      }
    };
    return repoObj;
  }

  function detectProgramContexts(text, spec) {
    const pats = spec.program_contexts || {};
    return Object.keys(pats).filter(function (k) { return new RegExp(pats[k], "i").test(text); }).sort();
  }

  function selectCitations(repo, entryId, contexts, jurisdictionCode) {
    const binds = repo.bindingsByEntry[entryId] || [];
    if (!binds.length) return [];
    const entry = repo.entriesById[entryId];
    if (entry && entry.jurisdiction_code !== "US") {
      const seenU = {};
      const outLocal = [];
      binds.forEach(function (b) {
        if (!seenU[b.authority_url]) {
          seenU[b.authority_url] = true;
          outLocal.push({ label: b.citation_label, url: b.authority_url });
        }
      });
      return outLocal;
    }

    const specific = binds.filter(function (b) { return (b.program_context || "GENERAL") !== "GENERAL"; });
    const progGroups = [];
    specific.forEach(function (b) {
      if (progGroups.indexOf(b.program_context) === -1) progGroups.push(b.program_context);
    });

    let chosen;
    if (progGroups.length <= 1) {
      chosen = [binds[0]];
    } else {
      const matched = progGroups.filter(function (p) { return contexts.indexOf(p) !== -1; });
      const wanted = matched.length ? matched : progGroups;
      const seen = {};
      chosen = [];
      specific.forEach(function (b) {
        if (wanted.indexOf(b.program_context) !== -1 && !seen[b.program_context]) {
          seen[b.program_context] = true;
          chosen.push(b);
        }
      });
    }

    const out = chosen.map(function (b) { return { label: b.citation_label, url: b.authority_url }; });
    const jur = jurisdictionCode || "ALL";
    if (jur !== "ALL" && jur !== "US") {
      const reps = repo.replacementsIndex[entryId + "::" + jur] || [];
      reps.forEach(function (rep) {
        if (rep.verification_status === "verified") {
          (repo.bindingsByEntry[rep.entry_id] || []).forEach(function (rb) {
            if (rb.binding_role === "jurisdiction_agency" && !out.some(function (c) { return c.url === rb.authority_url; })) {
              out.push({ label: rb.citation_label, url: rb.authority_url });
            }
          });
        }
      });
    }
    return out;
  }

  function citeFields(cites) {
    if (!cites || !cites.length) return {};
    return { citation: cites[0].label, url: cites[0].url, citations: cites };
  }

  function assign(target, extra) {
    Object.keys(extra).forEach(function (k) { target[k] = extra[k]; });
    return target;
  }

  function lintTextV3(text, repo, mode, language, referenceSourceText, jurisdictionCode, asOfDate) {
    const spec = repo.lint_spec;
    const mMode = mode || "resident";
    const lang = language || "en";
    const jur = jurisdictionCode || "ALL";
    const asOf = asOfDate || "2026-12-01";
    const isEs = lang.toLowerCase().indexOf("es") === 0;
    const s = normalizeText(text);
    const lower = s.toLowerCase();
    const unquoted = blankQuotes(s).replace(termsOfArtRx(spec, true), function (m) { return " ".repeat(m.length); });
    const sources = spec.finding_sources || {};
    const contexts = detectProgramContexts(s, spec);
    let order = 0;
    const tierA = [];
    const tierB = [];
    const matchedEntriesForParams = [];

    function cand(bucket, start, end, finding, group) {
      bucket.push({ start: start, end: end, order: order++, group: group, finding: finding });
    }

    const excludedEntryIds = {};
    if (jur !== "ALL" && jur !== "US") {
      const jObj = repo.jurisdictionsByCode[jur];
      const jName = jObj ? jObj.select_label : jur;
      repo.entries.forEach(function (entry) {
        if (entry.jurisdiction_code !== "US" || (entry.not_used_in || []).indexOf(jur) === -1) return;
        excludedEntryIds[entry.entry_id] = true;
        const tokens = (entry.jurisdiction_mismatch_tokens || []).concat(entry.match_tokens || []);
        if (!tokens.length) return;
        let reps = (repo.replacementsIndex[entry.entry_id + "::" + jur] || []).filter(function (r) {
          return r.verification_status === "verified";
        });
        if (!reps.length && entry.entry_id === "snap-program" && jur === "US-PR" && repo.entriesById["pr-pan-benefit"]) {
          reps = [repo.entriesById["pr-pan-benefit"]];
        }
        const repEntry = reps.length ? reps[0] : null;
        const cites = repEntry
          ? selectCitations(repo, repEntry.entry_id, contexts, jur)
          : selectCitations(repo, entry.entry_id, contexts, jur);
        tokens.forEach(function (tok) {
          if (tok.length < 3) return;
          const rx = buildEscapedPattern(tok, isUpperToken(tok), true);
          let m;
          while ((m = rx.exec(unquoted)) !== null) {
            const msg = "'" + m[0] + "' does not apply in " + jName + ".";
            const sug = repEntry
              ? "Use '" + repEntry.term + "' ('" + repEntry.resident_plain_term + "')."
              : "Remove '" + m[0] + "' for " + jName + "; check the linked source.";
            cand(tierA, m.index, m.index + m[0].length, assign({
              severity: "error",
              category: "jurisdiction_mismatch",
              matched: m[0],
              entry_id: repEntry ? repEntry.entry_id : entry.entry_id
            }, assign(citeFields(cites), {
              message: msg,
              suggestion: sug
            })), "jur_mismatch:" + entry.entry_id);
          }
        });
      });
    }

    Object.keys(spec.bare_acronyms).forEach(function (acr) {
      if (jur === "US-PR" && acr === "SNAP") return;
      const meta = spec.bare_acronyms[acr];
      const rx = buildEscapedPattern(acr, true, false);
      const m = rx.exec(s);
      if (!m) return;
      if (lower.indexOf(meta.plain.toLowerCase()) !== -1 || lower.indexOf(meta.expansion.toLowerCase()) !== -1) return;
      const sameWords = meta.plain.toLowerCase() === meta.expansion.toLowerCase();
      cand(tierA, m.index, m.index + m[0].length, {
        severity: meta.severity,
        category: "bare_acronym",
        matched: acr,
        message: "Acronym '" + acr + "' appears without its full name or a plain explanation.",
        suggestion: sameWords ? "Spell it out: " + meta.expansion : "Spell it out (" + meta.expansion + ") or say: " + meta.plain
      }, "acr:" + acr);
    });

    const tokenExceptions = {};
    spec.inflected_substitutions.forEach(function (item) {
      if (item.negative_lookahead) tokenExceptions[item.from.toLowerCase()] = item.negative_lookahead;
    });

    repo.entries.forEach(function (entry) {
      const eid = entry.entry_id;
      if (excludedEntryIds[eid]) return;
      if (entry.jurisdiction_code !== "US" && jur !== entry.jurisdiction_code) return;
      if (mMode === "staff" && entry.primary_layer === "Resident & Notice Copy") return;
      if (buildEscapedPattern(entry.resident_plain_term, false, false).test(unquoted)) return;
      const cites = selectCitations(repo, eid, contexts, jur);
      const keep = entry.checker_action === "keep_and_explain";
      const reps = (jur !== "ALL" && jur !== "US") ? (repo.replacementsIndex[eid + "::" + jur] || []) : [];
      const localRep = (reps.length && reps[0].verification_status === "verified") ? reps[0] : null;
      const suggestion = (localRep && !entry.checker_advice)
        ? localRep.resident_plain_term
        : (entry.checker_advice || entry.checker_suggestion || entry.resident_plain_term);
      let matchedAny = false;
      (entry.match_tokens || []).forEach(function (tok) {
        if (tok.length < 3) return;
        let rx = buildEscapedPattern(tok, isUpperToken(tok), true);
        const exc = tokenExceptions[tok.toLowerCase()];
        if (exc) rx = new RegExp(rx.source + "(?!" + exc + ")", rx.flags);
        let m;
        while ((m = rx.exec(unquoted)) !== null) {
          matchedAny = true;
          const finding = keep ? assign({
            severity: "info",
            category: "keep_and_explain",
            matched: m[0],
            entry_id: eid,
            concept_id: eid
          }, assign(citeFields(cites), {
            message: "Keep '" + m[0] + "'. It is a legal or program term that readers expect. Explain it the first time you use it.",
            suggestion: suggestion
          })) : assign({
            severity: "warning",
            category: entry.primary_layer,
            matched: m[0],
            entry_id: eid,
            concept_id: eid
          }, assign(citeFields(cites), {
            message: "Replace or explain '" + m[0] + "'.",
            suggestion: suggestion
          }));
          cand(tierA, m.index, m.index + m[0].length, finding, "entry:" + eid);
        }
      });
      if (matchedAny && entry.parameter_refs && entry.parameter_refs.length) {
        matchedEntriesForParams.push(entry);
      }
    });

    (isEs ? spec.legalese_terms_es || [] : spec.legalese_terms).forEach(function (item) {
      let rx = item.pattern ? new RegExp(item.pattern, "i") : buildEscapedPattern(item.term, false, false);
      if (item.negative_lookahead) rx = new RegExp(rx.source + "(?!" + item.negative_lookahead + ")", rx.flags);
      const m = rx.exec(unquoted);
      if (m) {
        const finding = assign({
          severity: "warning",
          category: "legalese",
          matched: m[0]
        }, assign(citeFields(sources.legalese ? [sources.legalese] : []), {
          message: isEs
            ? "'" + m[0] + "' is formal wording. Plain Spanish is easier to read."
            : item.kind === "formal"
            ? "'" + m[0] + "' is a formal word. A plainer word is easier to read."
            : "'" + m[0] + "' is legal jargon that plain language guidelines say to avoid.",
          suggestion: item.suggestion
        }));
        if (item.suggestion_lang) finding.suggestion_lang = item.suggestion_lang;
        cand(tierA, m.index, m.index + m[0].length, finding, "legalese:" + item.term);
      }
    });

    if (!isEs) {
      spec.nominalization_patterns.forEach(function (item) {
        const m = new RegExp(item.pattern, "i").exec(unquoted);
        if (m) {
          cand(tierB, m.index, m.index + m[0].length, {
            severity: "warning",
            category: "hidden_verb",
            matched: m[0],
            message: "Hidden verb. A noun is doing the work of a verb.",
            suggestion: item.suggestion
          }, "nominal:" + item.pattern);
        }
      });
    }

    const passiveRx = new RegExp(isEs ? spec.passive_voice_pattern_es : spec.passive_voice_pattern, "gi");
    let pm;
    while ((pm = passiveRx.exec(unquoted)) !== null) {
      cand(tierB, pm.index, pm.index + pm[0].length, assign({
        severity: "warning",
        category: "passive_voice",
        matched: pm[0]
      }, assign(citeFields(sources.passive_voice ? [sources.passive_voice] : []), {
        message: "Possible passive voice. The reader may not know who acts.",
        suggestion: isEs
          ? "Name who does the action, for example 'suspenderemos' instead of 'ser\u00e1n suspendidos'."
          : "Name who does the action, for example 'We denied' instead of 'was denied'."
      })), "passive");
    }

    function rankCmp(a, b) {
      const lenDiff = (b.end - b.start) - (a.end - a.start);
      if (lenDiff !== 0) return lenDiff;
      const sevDiff = SEVERITY_RANK[a.finding.severity] - SEVERITY_RANK[b.finding.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.order - b.order;
    }

    function overlaps(c, pool) {
      return pool.some(function (a) { return c.start < a.end && a.start < c.end; });
    }

    const accepted = [];
    const usedGroups = {};
    tierA.slice().sort(rankCmp).forEach(function (c) {
      if (usedGroups[c.group] || overlaps(c, accepted)) return;
      usedGroups[c.group] = true;
      accepted.push(c);
    });
    const acceptedA = accepted.slice();
    tierB.slice().sort(rankCmp).forEach(function (c) {
      const pool = c.group === "passive" ? accepted.filter(function (a) { return acceptedA.indexOf(a) === -1; }) : accepted;
      if ((c.group !== "passive" && usedGroups[c.group]) || overlaps(c, pool)) return;
      usedGroups[c.group] = true;
      accepted.push(c);
    });

    findSwaps(s, spec, lang).forEach(function (sw) {
      if (acceptedA.some(function (a) { return sw.start < a.end && a.start < sw.end; })) return;
      const finding = assign({
        severity: "warning",
        category: "formal_word",
        matched: sw.matched
      }, assign(citeFields(sources.legalese ? [sources.legalese] : []), {
        message: (isEs ? "'" + sw.matched + "' is formal wording." : "'" + sw.matched + "' is a formal word.") +
          " The fix button changes it to '" + sw.replacement + "'.",
        suggestion: sw.replacement
      }));
      if (isEs) finding.suggestion_lang = "es";
      accepted.push({ start: sw.start, end: sw.end, order: order++, group: "swap", finding: finding });
    });

    accepted.sort(function (a, b) { return a.start - b.start || a.order - b.order; });
    const findings = accepted.map(function (c) { return c.finding; });

    const emitted = {};
    const spans = splitSentenceSpans(s, spec);
    spans.forEach(function (sp, idx) {
      const sent = s.slice(sp[0], sp[1]);
      const prev = idx > 0 ? s.slice(spans[idx - 1][0], spans[idx - 1][1]) : "";
      spec.sentence_rules.forEach(function (rule) {
        const grp = rule.group || rule.rule_id;
        if (emitted[grp]) return;
        const all = rule.all_of.every(function (p) { return new RegExp(p, "i").test(sent); });
        if (!all) return;
        if (rule.previous_any_of && !rule.previous_any_of.some(function (p) { return new RegExp(p, "i").test(prev); })) return;
        const excluded = (rule.none_of || []).some(function (p) {
          const rx = new RegExp(p, "i");
          return rx.test(sent) || rx.test(prev);
        });
        if (excluded) return;
        if ((rule.none_of_in_sentence || []).some(function (p) { return new RegExp(p, "i").test(sent); })) return;
        emitted[grp] = true;
        const ruleEid = rule.entry_id || rule.concept_id;
        findings.push(assign({
          severity: rule.severity,
          category: rule.category,
          matched: rule.matched_label,
          entry_id: ruleEid,
          concept_id: ruleEid
        }, assign(citeFields(selectCitations(repo, ruleEid, contexts, jur)), {
          message: rule.message,
          suggestion: rule.suggestion
        })));
      });
    });

    const effJur = jur === "ALL" ? "US" : jur;
    const seenStaleParams = {};
    matchedEntriesForParams.forEach(function (mEntry) {
      (mEntry.parameter_refs || []).forEach(function (pref) {
        if (seenStaleParams[pref]) return;
        const pRes = repo.resolveParameter(pref, effJur, asOf, 1);
        if (pRes.status !== "verified" && pRes.out_of_window) {
          seenStaleParams[pref] = true;
          const slot = repo.paramsByKey[pref];
          findings.push(assign({
            severity: "warning",
            category: "stale_parameter_window",
            matched: slot.label,
            entry_id: mEntry.entry_id
          }, assign(citeFields([{ label: slot.authority_citation, url: slot.authority_url }]), {
            message: "No verified rule value covers " + formatPlainDate(asOf) + " for '" + slot.label + "'.",
            suggestion: "Verify whether a newer Federal Register or agency update is in effect for that date before sending."
          })));
        }
      });
    });

    const preservation = { missing_citations: [], missing_dates: [], missing_numbers: [] };
    if (referenceSourceText) {
      const srcTok = extractPreservedTokens(referenceSourceText, spec);
      const outTok = extractPreservedTokens(s, spec);
      ["citations", "dates", "numbers"].forEach(function (g) {
        const kept = {};
        outTok[g].forEach(function (v) { kept[normalizePreserved(g, v)] = true; });
        const missing = srcTok[g].filter(function (v) { return !kept[normalizePreserved(g, v)]; });
        preservation["missing_" + g] = missing;
        missing.forEach(function (val) {
          findings.push({
            severity: "error",
            category: "dropped_fact",
            matched: val,
            message: "Rewrite dropped '" + val + "' (" + g + ") from the original text.",
            suggestion: "Restore '" + val + "' exactly."
          });
        });
      });
    }

    const readability = computeReadabilityV3(s, lang, spec);
    if (mMode === "staff") {
      readability.target_applies = false;
      readability.meets_plain_target = true;
    }

    function count(sev) { return findings.filter(function (f) { return f.severity === sev; }).length; }

    return {
      mode: mMode,
      language: isEs ? "es" : "en",
      jurisdiction_code: jur,
      as_of_date: asOf,
      program_contexts: contexts,
      readability: readability,
      finding_count: findings.length,
      error_count: count("error"),
      warning_count: count("warning"),
      info_count: count("info"),
      findings: findings,
      preservation: preservation
    };
  }

  return {
    createRepository: createRepository,
    computeReadabilityV3: computeReadabilityV3,
    findSwaps: findSwaps,
    applyInflectedRewrites: applyInflectedRewrites,
    extractPreservedTokens: extractPreservedTokens,
    normalizePreserved: normalizePreserved,
    splitSentenceSpans: splitSentenceSpans,
    countSyllablesEn: countSyllablesEn,
    countSyllablesEs: countSyllablesEs,
    formatPlainDate: formatPlainDate,
    formatCurrency: formatCurrency,
    lintTextV3: lintTextV3
  };
});
