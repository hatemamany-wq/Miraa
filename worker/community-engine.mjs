import * as nodeCrypto from 'node:crypto'; const require = name => {if(name==='node:crypto')return nodeCrypto;throw Error('Unsupported module '+name);};
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// functions/games.cjs
var require_games = __commonJS({
  "functions/games.cjs"(exports, module) {
    "use strict";
    var { randomInt } = __require("node:crypto");
    function tripoliDay(now = Date.now()) {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tripoli", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
    }
    function shuffle(deck) {
      for (let i = deck.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      return deck;
    }
    function publicBoard(s) {
      return { day: s.day, revision: s.revision, matched: s.matched, open: s.openIndex === null ? null : { index: s.openIndex, value: s.deck[s.openIndex] }, lastPair: s.lastPair || [], turns: s.turns, complete: s.matched.length === 16 };
    }
    function installGames({ exports: exports2, wrap, db, member, key: key2, timestamp, getAuth, HttpsError }) {
      const fail = (m) => {
        throw new HttpsError("failed-precondition", m);
      };
      exports2.startDailyGame = wrap(async (r) => {
        const { id } = await member(r), u = await getAuth().getUser(id), ref = db.doc(`dailySessions/${id}`);
        let result;
        await db.runTransaction(async (tx) => {
          const old = (await tx.get(ref)).data(), day = tripoliDay();
          if (old?.day === day && old.matched.length < 16) {
            result = publicBoard(old);
            return;
          }
          const next = { day, deck: shuffle([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7]), matched: [], openIndex: null, lastPair: [], turns: 0, revision: (old?.revision || 0) + 1, lastActionAt: 0, displayName: u.displayName || "\u0639\u0636\u0648 \u0645\u0631\u0622\u0629", photoURL: /^https:\/\//.test(u.photoURL || "") ? u.photoURL : "", startedAt: Date.now() };
          tx.set(ref, next);
          result = publicBoard(next);
        });
        return result;
      });
      exports2.flipDailyCard = wrap(async (r) => {
        const { id } = await member(r), index = Number(r.data?.index), revision = Number(r.data?.revision), ref = db.doc(`dailySessions/${id}`);
        if (!Number.isInteger(index) || index < 0 || index > 15 || !Number.isInteger(revision)) fail("\u0627\u062E\u062A\u0631 \u0628\u0637\u0627\u0642\u0629 \u0635\u0627\u0644\u062D\u0629");
        let result;
        await db.runTransaction(async (tx) => {
          const old = (await tx.get(ref)).data(), now = Date.now(), day = tripoliDay();
          if (!old || old.day !== day) fail("\u0628\u062F\u0623 \u064A\u0648\u0645 \u062C\u062F\u064A\u062F\u061B \u0627\u0641\u062A\u062D \u0644\u0648\u062D\u0629 \u062C\u062F\u064A\u062F\u0629");
          if (old.revision !== revision) fail("\u062A\u063A\u064A\u0631\u062A \u0627\u0644\u0644\u0648\u062D\u0629 \u0641\u064A \u0646\u0627\u0641\u0630\u0629 \u0623\u062E\u0631\u0649\u061B \u0627\u0641\u062A\u062D \u0627\u0644\u0644\u0639\u0628\u0629 \u0644\u062A\u062D\u062F\u064A\u062B\u0647\u0627");
          if (now - old.lastActionAt < 250) fail("\u0627\u0646\u062A\u0638\u0631 \u0644\u062D\u0638\u0629 \u0642\u0628\u0644 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629");
          if (old.matched.includes(index) || old.openIndex === index) fail("\u0627\u062E\u062A\u0631 \u0628\u0637\u0627\u0642\u0629 \u0623\u062E\u0631\u0649");
          const next = { ...old, revision: old.revision + 1, lastActionAt: now, lastPair: [] };
          let points = 0;
          if (old.openIndex === null) next.openIndex = index;
          else {
            next.turns++;
            next.lastPair = [{ index: old.openIndex, value: old.deck[old.openIndex] }, { index, value: old.deck[index] }];
            next.openIndex = null;
            if (old.deck[index] === old.deck[old.openIndex]) {
              next.matched = [...old.matched, index, old.openIndex];
              points = 10;
              if (next.matched.length === 16) points += 20;
            }
          }
          const scoreRef = db.doc(`dailyPlayers/${day}_${id}`), score = points ? (await tx.get(scoreRef)).data() || {} : null;
          tx.set(ref, next);
          if (points) tx.set(scoreRef, { day, memberId: id, displayName: old.displayName, photoURL: old.photoURL, points: (score.points || 0) + points, reachedAt: now, updatedAt: timestamp() });
          result = { ...publicBoard(next), pointsEarned: points };
        });
        return result;
      });
      async function archiveDay(day) {
        const q = await db.collection("dailyPlayers").where("day", "==", day).orderBy("points", "desc").orderBy("reachedAt", "asc").limit(3).get(), ref = db.doc(`dailyHonours/${day}`);
        await db.runTransaction(async (tx) => {
          if ((await tx.get(ref)).exists) return;
          tx.create(ref, { day, leaders: q.docs.map((d) => {
            const x = d.data();
            return { memberId: x.memberId, displayName: x.displayName, photoURL: x.photoURL, points: x.points };
          }), createdAt: timestamp() });
        });
      }
      return { archiveDay };
    }
    module.exports = { installGames, tripoliDay, publicBoard };
  }
});

// vendor/chess.js
var chess_exports = {};
__export(chess_exports, {
  BISHOP: () => BISHOP,
  BLACK: () => BLACK,
  Chess: () => Chess,
  DEFAULT_POSITION: () => DEFAULT_POSITION,
  KING: () => KING,
  KNIGHT: () => KNIGHT,
  Move: () => Move,
  PAWN: () => PAWN,
  QUEEN: () => QUEEN,
  ROOK: () => ROOK,
  SEVEN_TAG_ROSTER: () => SEVEN_TAG_ROSTER,
  SQUARES: () => SQUARES,
  WHITE: () => WHITE,
  validateFen: () => validateFen,
  xoroshiro128: () => xoroshiro128
});
function rootNode(comment) {
  return comment !== null ? { comment, variations: [] } : { variations: [] };
}
function node(move, suffix, nag, comment, variations) {
  const node2 = { move, variations };
  if (suffix) {
    node2.suffix = suffix;
  }
  if (nag) {
    node2.nag = nag;
  }
  if (comment !== null) {
    node2.comment = comment;
  }
  return node2;
}
function lineToTree(...nodes) {
  const [root, ...rest] = nodes;
  let parent = root;
  for (const child of rest) {
    if (child !== null) {
      parent.variations = [child, ...child.variations];
      child.variations = [];
      parent = child;
    }
  }
  return root;
}
function pgn(headers, game) {
  if (game.marker && game.marker.comment) {
    let node2 = game.root;
    while (true) {
      const next = node2.variations[0];
      if (!next) {
        node2.comment = game.marker.comment;
        break;
      }
      node2 = next;
    }
  }
  return {
    headers,
    root: game.root,
    result: (game.marker && game.marker.result) ?? void 0
  };
}
function peg$subclass(child, parent) {
  function C() {
    this.constructor = child;
  }
  C.prototype = parent.prototype;
  child.prototype = new C();
}
function peg$SyntaxError(message, expected, found, location) {
  var self = Error.call(this, message);
  if (Object.setPrototypeOf) {
    Object.setPrototypeOf(self, peg$SyntaxError.prototype);
  }
  self.expected = expected;
  self.found = found;
  self.location = location;
  self.name = "SyntaxError";
  return self;
}
function peg$padEnd(str, targetLength, padString) {
  padString = padString || " ";
  if (str.length > targetLength) {
    return str;
  }
  targetLength -= str.length;
  padString += padString.repeat(targetLength);
  return str + padString.slice(0, targetLength);
}
function peg$parse(input, options) {
  options = options !== void 0 ? options : {};
  var peg$FAILED = {};
  var peg$source = options.grammarSource;
  var peg$startRuleFunctions = { pgn: peg$parsepgn };
  var peg$startRuleFunction = peg$parsepgn;
  var peg$c0 = "[";
  var peg$c1 = '"';
  var peg$c2 = "]";
  var peg$c3 = ".";
  var peg$c4 = "O-O-O";
  var peg$c5 = "O-O";
  var peg$c6 = "0-0-0";
  var peg$c7 = "0-0";
  var peg$c8 = "$";
  var peg$c9 = "{";
  var peg$c10 = "}";
  var peg$c11 = ";";
  var peg$c12 = "(";
  var peg$c13 = ")";
  var peg$c14 = "1-0";
  var peg$c15 = "0-1";
  var peg$c16 = "1/2-1/2";
  var peg$c17 = "*";
  var peg$r0 = /^[a-zA-Z]/;
  var peg$r1 = /^[^"]/;
  var peg$r2 = /^[0-9]/;
  var peg$r3 = /^[.]/;
  var peg$r4 = /^[a-zA-Z1-8\-=]/;
  var peg$r5 = /^[+#]/;
  var peg$r6 = /^[!?]/;
  var peg$r7 = /^[^}]/;
  var peg$r8 = /^[^\r\n]/;
  var peg$r9 = /^[ \t\r\n]/;
  var peg$e0 = peg$otherExpectation("tag pair");
  var peg$e1 = peg$literalExpectation("[", false);
  var peg$e2 = peg$literalExpectation('"', false);
  var peg$e3 = peg$literalExpectation("]", false);
  var peg$e4 = peg$otherExpectation("tag name");
  var peg$e5 = peg$classExpectation([["a", "z"], ["A", "Z"]], false, false);
  var peg$e6 = peg$otherExpectation("tag value");
  var peg$e7 = peg$classExpectation(['"'], true, false);
  var peg$e8 = peg$otherExpectation("move number");
  var peg$e9 = peg$classExpectation([["0", "9"]], false, false);
  var peg$e10 = peg$literalExpectation(".", false);
  var peg$e11 = peg$classExpectation(["."], false, false);
  var peg$e12 = peg$otherExpectation("standard algebraic notation");
  var peg$e13 = peg$literalExpectation("O-O-O", false);
  var peg$e14 = peg$literalExpectation("O-O", false);
  var peg$e15 = peg$literalExpectation("0-0-0", false);
  var peg$e16 = peg$literalExpectation("0-0", false);
  var peg$e17 = peg$classExpectation([["a", "z"], ["A", "Z"], ["1", "8"], "-", "="], false, false);
  var peg$e18 = peg$classExpectation(["+", "#"], false, false);
  var peg$e19 = peg$otherExpectation("suffix annotation");
  var peg$e20 = peg$classExpectation(["!", "?"], false, false);
  var peg$e21 = peg$otherExpectation("NAG");
  var peg$e22 = peg$literalExpectation("$", false);
  var peg$e23 = peg$otherExpectation("brace comment");
  var peg$e24 = peg$literalExpectation("{", false);
  var peg$e25 = peg$classExpectation(["}"], true, false);
  var peg$e26 = peg$literalExpectation("}", false);
  var peg$e27 = peg$otherExpectation("rest of line comment");
  var peg$e28 = peg$literalExpectation(";", false);
  var peg$e29 = peg$classExpectation(["\r", "\n"], true, false);
  var peg$e30 = peg$otherExpectation("variation");
  var peg$e31 = peg$literalExpectation("(", false);
  var peg$e32 = peg$literalExpectation(")", false);
  var peg$e33 = peg$otherExpectation("game termination marker");
  var peg$e34 = peg$literalExpectation("1-0", false);
  var peg$e35 = peg$literalExpectation("0-1", false);
  var peg$e36 = peg$literalExpectation("1/2-1/2", false);
  var peg$e37 = peg$literalExpectation("*", false);
  var peg$e38 = peg$otherExpectation("whitespace");
  var peg$e39 = peg$classExpectation([" ", "	", "\r", "\n"], false, false);
  var peg$f0 = function(headers, game) {
    return pgn(headers, game);
  };
  var peg$f1 = function(tagPairs) {
    return Object.fromEntries(tagPairs);
  };
  var peg$f2 = function(tagName, tagValue) {
    return [tagName, tagValue];
  };
  var peg$f3 = function(root, marker) {
    return { root, marker };
  };
  var peg$f4 = function(comment, moves) {
    return lineToTree(rootNode(comment), ...moves.flat());
  };
  var peg$f5 = function(san, suffix, nag, comment, variations) {
    return node(san, suffix, nag, comment, variations);
  };
  var peg$f6 = function(nag) {
    return nag;
  };
  var peg$f7 = function(comment) {
    return comment.replace(/[\r\n]+/g, " ");
  };
  var peg$f8 = function(comment) {
    return comment.trim();
  };
  var peg$f9 = function(line) {
    return line;
  };
  var peg$f10 = function(result, comment) {
    return { result, comment };
  };
  var peg$currPos = options.peg$currPos | 0;
  var peg$posDetailsCache = [{ line: 1, column: 1 }];
  var peg$maxFailPos = peg$currPos;
  var peg$maxFailExpected = options.peg$maxFailExpected || [];
  var peg$silentFails = options.peg$silentFails | 0;
  var peg$result;
  if (options.startRule) {
    if (!(options.startRule in peg$startRuleFunctions)) {
      throw new Error(`Can't start parsing from rule "` + options.startRule + '".');
    }
    peg$startRuleFunction = peg$startRuleFunctions[options.startRule];
  }
  function peg$literalExpectation(text, ignoreCase) {
    return { type: "literal", text, ignoreCase };
  }
  function peg$classExpectation(parts, inverted, ignoreCase) {
    return { type: "class", parts, inverted, ignoreCase };
  }
  function peg$endExpectation() {
    return { type: "end" };
  }
  function peg$otherExpectation(description) {
    return { type: "other", description };
  }
  function peg$computePosDetails(pos) {
    var details = peg$posDetailsCache[pos];
    var p;
    if (details) {
      return details;
    } else {
      if (pos >= peg$posDetailsCache.length) {
        p = peg$posDetailsCache.length - 1;
      } else {
        p = pos;
        while (!peg$posDetailsCache[--p]) {
        }
      }
      details = peg$posDetailsCache[p];
      details = {
        line: details.line,
        column: details.column
      };
      while (p < pos) {
        if (input.charCodeAt(p) === 10) {
          details.line++;
          details.column = 1;
        } else {
          details.column++;
        }
        p++;
      }
      peg$posDetailsCache[pos] = details;
      return details;
    }
  }
  function peg$computeLocation(startPos, endPos, offset) {
    var startPosDetails = peg$computePosDetails(startPos);
    var endPosDetails = peg$computePosDetails(endPos);
    var res = {
      source: peg$source,
      start: {
        offset: startPos,
        line: startPosDetails.line,
        column: startPosDetails.column
      },
      end: {
        offset: endPos,
        line: endPosDetails.line,
        column: endPosDetails.column
      }
    };
    return res;
  }
  function peg$fail(expected) {
    if (peg$currPos < peg$maxFailPos) {
      return;
    }
    if (peg$currPos > peg$maxFailPos) {
      peg$maxFailPos = peg$currPos;
      peg$maxFailExpected = [];
    }
    peg$maxFailExpected.push(expected);
  }
  function peg$buildStructuredError(expected, found, location) {
    return new peg$SyntaxError(
      peg$SyntaxError.buildMessage(expected, found),
      expected,
      found,
      location
    );
  }
  function peg$parsepgn() {
    var s0, s1, s2;
    s0 = peg$currPos;
    s1 = peg$parsetagPairSection();
    s2 = peg$parsemoveTextSection();
    s0 = peg$f0(s1, s2);
    return s0;
  }
  function peg$parsetagPairSection() {
    var s0, s1, s2;
    s0 = peg$currPos;
    s1 = [];
    s2 = peg$parsetagPair();
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      s2 = peg$parsetagPair();
    }
    s2 = peg$parse_();
    s0 = peg$f1(s1);
    return s0;
  }
  function peg$parsetagPair() {
    var s0, s2, s4, s6, s7, s8, s10;
    peg$silentFails++;
    s0 = peg$currPos;
    peg$parse_();
    if (input.charCodeAt(peg$currPos) === 91) {
      s2 = peg$c0;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e1);
      }
    }
    if (s2 !== peg$FAILED) {
      peg$parse_();
      s4 = peg$parsetagName();
      if (s4 !== peg$FAILED) {
        peg$parse_();
        if (input.charCodeAt(peg$currPos) === 34) {
          s6 = peg$c1;
          peg$currPos++;
        } else {
          s6 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e2);
          }
        }
        if (s6 !== peg$FAILED) {
          s7 = peg$parsetagValue();
          if (input.charCodeAt(peg$currPos) === 34) {
            s8 = peg$c1;
            peg$currPos++;
          } else {
            s8 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e2);
            }
          }
          if (s8 !== peg$FAILED) {
            peg$parse_();
            if (input.charCodeAt(peg$currPos) === 93) {
              s10 = peg$c2;
              peg$currPos++;
            } else {
              s10 = peg$FAILED;
              if (peg$silentFails === 0) {
                peg$fail(peg$e3);
              }
            }
            if (s10 !== peg$FAILED) {
              s0 = peg$f2(s4, s7);
            } else {
              peg$currPos = s0;
              s0 = peg$FAILED;
            }
          } else {
            peg$currPos = s0;
            s0 = peg$FAILED;
          }
        } else {
          peg$currPos = s0;
          s0 = peg$FAILED;
        }
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      if (peg$silentFails === 0) {
        peg$fail(peg$e0);
      }
    }
    return s0;
  }
  function peg$parsetagName() {
    var s0, s1, s2;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r0.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e5);
      }
    }
    if (s2 !== peg$FAILED) {
      while (s2 !== peg$FAILED) {
        s1.push(s2);
        s2 = input.charAt(peg$currPos);
        if (peg$r0.test(s2)) {
          peg$currPos++;
        } else {
          s2 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e5);
          }
        }
      }
    } else {
      s1 = peg$FAILED;
    }
    if (s1 !== peg$FAILED) {
      s0 = input.substring(s0, peg$currPos);
    } else {
      s0 = s1;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e4);
      }
    }
    return s0;
  }
  function peg$parsetagValue() {
    var s0, s1, s2;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r1.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e7);
      }
    }
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      s2 = input.charAt(peg$currPos);
      if (peg$r1.test(s2)) {
        peg$currPos++;
      } else {
        s2 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e7);
        }
      }
    }
    s0 = input.substring(s0, peg$currPos);
    peg$silentFails--;
    s1 = peg$FAILED;
    if (peg$silentFails === 0) {
      peg$fail(peg$e6);
    }
    return s0;
  }
  function peg$parsemoveTextSection() {
    var s0, s1, s3;
    s0 = peg$currPos;
    s1 = peg$parseline();
    peg$parse_();
    s3 = peg$parsegameTerminationMarker();
    if (s3 === peg$FAILED) {
      s3 = null;
    }
    peg$parse_();
    s0 = peg$f3(s1, s3);
    return s0;
  }
  function peg$parseline() {
    var s0, s1, s2, s3;
    s0 = peg$currPos;
    s1 = peg$parsecomment();
    if (s1 === peg$FAILED) {
      s1 = null;
    }
    s2 = [];
    s3 = peg$parsemove();
    while (s3 !== peg$FAILED) {
      s2.push(s3);
      s3 = peg$parsemove();
    }
    s0 = peg$f4(s1, s2);
    return s0;
  }
  function peg$parsemove() {
    var s0, s4, s5, s6, s7, s8, s9, s10;
    s0 = peg$currPos;
    peg$parse_();
    peg$parsemoveNumber();
    peg$parse_();
    s4 = peg$parsesan();
    if (s4 !== peg$FAILED) {
      s5 = peg$parsesuffixAnnotation();
      if (s5 === peg$FAILED) {
        s5 = null;
      }
      s6 = [];
      s7 = peg$parsenag();
      while (s7 !== peg$FAILED) {
        s6.push(s7);
        s7 = peg$parsenag();
      }
      s7 = peg$parse_();
      s8 = peg$parsecomment();
      if (s8 === peg$FAILED) {
        s8 = null;
      }
      s9 = [];
      s10 = peg$parsevariation();
      while (s10 !== peg$FAILED) {
        s9.push(s10);
        s10 = peg$parsevariation();
      }
      s0 = peg$f5(s4, s5, s6, s8, s9);
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    return s0;
  }
  function peg$parsemoveNumber() {
    var s0, s1, s2, s3, s4, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r2.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e9);
      }
    }
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      s2 = input.charAt(peg$currPos);
      if (peg$r2.test(s2)) {
        peg$currPos++;
      } else {
        s2 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e9);
        }
      }
    }
    if (input.charCodeAt(peg$currPos) === 46) {
      s2 = peg$c3;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e10);
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = peg$parse_();
      s4 = [];
      s5 = input.charAt(peg$currPos);
      if (peg$r3.test(s5)) {
        peg$currPos++;
      } else {
        s5 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e11);
        }
      }
      while (s5 !== peg$FAILED) {
        s4.push(s5);
        s5 = input.charAt(peg$currPos);
        if (peg$r3.test(s5)) {
          peg$currPos++;
        } else {
          s5 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e11);
          }
        }
      }
      s1 = [s1, s2, s3, s4];
      s0 = s1;
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e8);
      }
    }
    return s0;
  }
  function peg$parsesan() {
    var s0, s1, s2, s3, s4, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = peg$currPos;
    if (input.substr(peg$currPos, 5) === peg$c4) {
      s2 = peg$c4;
      peg$currPos += 5;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e13);
      }
    }
    if (s2 === peg$FAILED) {
      if (input.substr(peg$currPos, 3) === peg$c5) {
        s2 = peg$c5;
        peg$currPos += 3;
      } else {
        s2 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e14);
        }
      }
      if (s2 === peg$FAILED) {
        if (input.substr(peg$currPos, 5) === peg$c6) {
          s2 = peg$c6;
          peg$currPos += 5;
        } else {
          s2 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e15);
          }
        }
        if (s2 === peg$FAILED) {
          if (input.substr(peg$currPos, 3) === peg$c7) {
            s2 = peg$c7;
            peg$currPos += 3;
          } else {
            s2 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e16);
            }
          }
          if (s2 === peg$FAILED) {
            s2 = peg$currPos;
            s3 = input.charAt(peg$currPos);
            if (peg$r0.test(s3)) {
              peg$currPos++;
            } else {
              s3 = peg$FAILED;
              if (peg$silentFails === 0) {
                peg$fail(peg$e5);
              }
            }
            if (s3 !== peg$FAILED) {
              s4 = [];
              s5 = input.charAt(peg$currPos);
              if (peg$r4.test(s5)) {
                peg$currPos++;
              } else {
                s5 = peg$FAILED;
                if (peg$silentFails === 0) {
                  peg$fail(peg$e17);
                }
              }
              if (s5 !== peg$FAILED) {
                while (s5 !== peg$FAILED) {
                  s4.push(s5);
                  s5 = input.charAt(peg$currPos);
                  if (peg$r4.test(s5)) {
                    peg$currPos++;
                  } else {
                    s5 = peg$FAILED;
                    if (peg$silentFails === 0) {
                      peg$fail(peg$e17);
                    }
                  }
                }
              } else {
                s4 = peg$FAILED;
              }
              if (s4 !== peg$FAILED) {
                s3 = [s3, s4];
                s2 = s3;
              } else {
                peg$currPos = s2;
                s2 = peg$FAILED;
              }
            } else {
              peg$currPos = s2;
              s2 = peg$FAILED;
            }
          }
        }
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = input.charAt(peg$currPos);
      if (peg$r5.test(s3)) {
        peg$currPos++;
      } else {
        s3 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e18);
        }
      }
      if (s3 === peg$FAILED) {
        s3 = null;
      }
      s2 = [s2, s3];
      s1 = s2;
    } else {
      peg$currPos = s1;
      s1 = peg$FAILED;
    }
    if (s1 !== peg$FAILED) {
      s0 = input.substring(s0, peg$currPos);
    } else {
      s0 = s1;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e12);
      }
    }
    return s0;
  }
  function peg$parsesuffixAnnotation() {
    var s0, s1, s2;
    peg$silentFails++;
    s0 = peg$currPos;
    s1 = [];
    s2 = input.charAt(peg$currPos);
    if (peg$r6.test(s2)) {
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e20);
      }
    }
    while (s2 !== peg$FAILED) {
      s1.push(s2);
      if (s1.length >= 2) {
        s2 = peg$FAILED;
      } else {
        s2 = input.charAt(peg$currPos);
        if (peg$r6.test(s2)) {
          peg$currPos++;
        } else {
          s2 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e20);
          }
        }
      }
    }
    if (s1.length < 1) {
      peg$currPos = s0;
      s0 = peg$FAILED;
    } else {
      s0 = s1;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e19);
      }
    }
    return s0;
  }
  function peg$parsenag() {
    var s0, s2, s3, s4, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    peg$parse_();
    if (input.charCodeAt(peg$currPos) === 36) {
      s2 = peg$c8;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e22);
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = peg$currPos;
      s4 = [];
      s5 = input.charAt(peg$currPos);
      if (peg$r2.test(s5)) {
        peg$currPos++;
      } else {
        s5 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e9);
        }
      }
      if (s5 !== peg$FAILED) {
        while (s5 !== peg$FAILED) {
          s4.push(s5);
          s5 = input.charAt(peg$currPos);
          if (peg$r2.test(s5)) {
            peg$currPos++;
          } else {
            s5 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e9);
            }
          }
        }
      } else {
        s4 = peg$FAILED;
      }
      if (s4 !== peg$FAILED) {
        s3 = input.substring(s3, peg$currPos);
      } else {
        s3 = s4;
      }
      if (s3 !== peg$FAILED) {
        s0 = peg$f6(s3);
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      if (peg$silentFails === 0) {
        peg$fail(peg$e21);
      }
    }
    return s0;
  }
  function peg$parsecomment() {
    var s0;
    s0 = peg$parsebraceComment();
    if (s0 === peg$FAILED) {
      s0 = peg$parserestOfLineComment();
    }
    return s0;
  }
  function peg$parsebraceComment() {
    var s0, s1, s2, s3, s4;
    peg$silentFails++;
    s0 = peg$currPos;
    if (input.charCodeAt(peg$currPos) === 123) {
      s1 = peg$c9;
      peg$currPos++;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e24);
      }
    }
    if (s1 !== peg$FAILED) {
      s2 = peg$currPos;
      s3 = [];
      s4 = input.charAt(peg$currPos);
      if (peg$r7.test(s4)) {
        peg$currPos++;
      } else {
        s4 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e25);
        }
      }
      while (s4 !== peg$FAILED) {
        s3.push(s4);
        s4 = input.charAt(peg$currPos);
        if (peg$r7.test(s4)) {
          peg$currPos++;
        } else {
          s4 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e25);
          }
        }
      }
      s2 = input.substring(s2, peg$currPos);
      if (input.charCodeAt(peg$currPos) === 125) {
        s3 = peg$c10;
        peg$currPos++;
      } else {
        s3 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e26);
        }
      }
      if (s3 !== peg$FAILED) {
        s0 = peg$f7(s2);
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e23);
      }
    }
    return s0;
  }
  function peg$parserestOfLineComment() {
    var s0, s1, s2, s3, s4;
    peg$silentFails++;
    s0 = peg$currPos;
    if (input.charCodeAt(peg$currPos) === 59) {
      s1 = peg$c11;
      peg$currPos++;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e28);
      }
    }
    if (s1 !== peg$FAILED) {
      s2 = peg$currPos;
      s3 = [];
      s4 = input.charAt(peg$currPos);
      if (peg$r8.test(s4)) {
        peg$currPos++;
      } else {
        s4 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e29);
        }
      }
      while (s4 !== peg$FAILED) {
        s3.push(s4);
        s4 = input.charAt(peg$currPos);
        if (peg$r8.test(s4)) {
          peg$currPos++;
        } else {
          s4 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e29);
          }
        }
      }
      s2 = input.substring(s2, peg$currPos);
      s0 = peg$f8(s2);
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e27);
      }
    }
    return s0;
  }
  function peg$parsevariation() {
    var s0, s2, s3, s5;
    peg$silentFails++;
    s0 = peg$currPos;
    peg$parse_();
    if (input.charCodeAt(peg$currPos) === 40) {
      s2 = peg$c12;
      peg$currPos++;
    } else {
      s2 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e31);
      }
    }
    if (s2 !== peg$FAILED) {
      s3 = peg$parseline();
      if (s3 !== peg$FAILED) {
        peg$parse_();
        if (input.charCodeAt(peg$currPos) === 41) {
          s5 = peg$c13;
          peg$currPos++;
        } else {
          s5 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e32);
          }
        }
        if (s5 !== peg$FAILED) {
          s0 = peg$f9(s3);
        } else {
          peg$currPos = s0;
          s0 = peg$FAILED;
        }
      } else {
        peg$currPos = s0;
        s0 = peg$FAILED;
      }
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      if (peg$silentFails === 0) {
        peg$fail(peg$e30);
      }
    }
    return s0;
  }
  function peg$parsegameTerminationMarker() {
    var s0, s1, s3;
    peg$silentFails++;
    s0 = peg$currPos;
    if (input.substr(peg$currPos, 3) === peg$c14) {
      s1 = peg$c14;
      peg$currPos += 3;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e34);
      }
    }
    if (s1 === peg$FAILED) {
      if (input.substr(peg$currPos, 3) === peg$c15) {
        s1 = peg$c15;
        peg$currPos += 3;
      } else {
        s1 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e35);
        }
      }
      if (s1 === peg$FAILED) {
        if (input.substr(peg$currPos, 7) === peg$c16) {
          s1 = peg$c16;
          peg$currPos += 7;
        } else {
          s1 = peg$FAILED;
          if (peg$silentFails === 0) {
            peg$fail(peg$e36);
          }
        }
        if (s1 === peg$FAILED) {
          if (input.charCodeAt(peg$currPos) === 42) {
            s1 = peg$c17;
            peg$currPos++;
          } else {
            s1 = peg$FAILED;
            if (peg$silentFails === 0) {
              peg$fail(peg$e37);
            }
          }
        }
      }
    }
    if (s1 !== peg$FAILED) {
      peg$parse_();
      s3 = peg$parsecomment();
      if (s3 === peg$FAILED) {
        s3 = null;
      }
      s0 = peg$f10(s1, s3);
    } else {
      peg$currPos = s0;
      s0 = peg$FAILED;
    }
    peg$silentFails--;
    if (s0 === peg$FAILED) {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e33);
      }
    }
    return s0;
  }
  function peg$parse_() {
    var s0, s1;
    peg$silentFails++;
    s0 = [];
    s1 = input.charAt(peg$currPos);
    if (peg$r9.test(s1)) {
      peg$currPos++;
    } else {
      s1 = peg$FAILED;
      if (peg$silentFails === 0) {
        peg$fail(peg$e39);
      }
    }
    while (s1 !== peg$FAILED) {
      s0.push(s1);
      s1 = input.charAt(peg$currPos);
      if (peg$r9.test(s1)) {
        peg$currPos++;
      } else {
        s1 = peg$FAILED;
        if (peg$silentFails === 0) {
          peg$fail(peg$e39);
        }
      }
    }
    peg$silentFails--;
    s1 = peg$FAILED;
    if (peg$silentFails === 0) {
      peg$fail(peg$e38);
    }
    return s0;
  }
  peg$result = peg$startRuleFunction();
  if (options.peg$library) {
    return (
      /** @type {any} */
      {
        peg$result,
        peg$currPos,
        peg$FAILED,
        peg$maxFailExpected,
        peg$maxFailPos
      }
    );
  }
  if (peg$result !== peg$FAILED && peg$currPos === input.length) {
    return peg$result;
  } else {
    if (peg$result !== peg$FAILED && peg$currPos < input.length) {
      peg$fail(peg$endExpectation());
    }
    throw peg$buildStructuredError(
      peg$maxFailExpected,
      peg$maxFailPos < input.length ? input.charAt(peg$maxFailPos) : null,
      peg$maxFailPos < input.length ? peg$computeLocation(peg$maxFailPos, peg$maxFailPos + 1) : peg$computeLocation(peg$maxFailPos, peg$maxFailPos)
    );
  }
}
function rotl(x, k) {
  return (x << k | x >> 64n - k) & 0xffffffffffffffffn;
}
function wrappingMul(x, y) {
  return x * y & MASK64;
}
function xoroshiro128(state) {
  return function() {
    let s0 = BigInt(state & MASK64);
    let s1 = BigInt(state >> 64n & MASK64);
    const result = wrappingMul(rotl(wrappingMul(s0, 5n), 7n), 9n);
    s1 ^= s0;
    s0 = (rotl(s0, 24n) ^ s1 ^ s1 << 16n) & MASK64;
    s1 = rotl(s1, 37n);
    state = s1 << 64n | s0;
    return result;
  };
}
function rank(square) {
  return square >> 4;
}
function file(square) {
  return square & 15;
}
function isDigit(c) {
  return "0123456789".indexOf(c) !== -1;
}
function algebraic(square) {
  const f = file(square);
  const r = rank(square);
  return "abcdefgh".substring(f, f + 1) + "87654321".substring(r, r + 1);
}
function swapColor(color) {
  return color === WHITE ? BLACK : WHITE;
}
function validateFen(fen) {
  const tokens = fen.split(/\s+/);
  if (tokens.length !== 6) {
    return {
      ok: false,
      error: "Invalid FEN: must contain six space-delimited fields"
    };
  }
  const moveNumber = parseInt(tokens[5], 10);
  if (isNaN(moveNumber) || moveNumber <= 0) {
    return {
      ok: false,
      error: "Invalid FEN: move number must be a positive integer"
    };
  }
  const halfMoves = parseInt(tokens[4], 10);
  if (isNaN(halfMoves) || halfMoves < 0) {
    return {
      ok: false,
      error: "Invalid FEN: half move counter number must be a non-negative integer"
    };
  }
  if (!/^(-|[abcdefgh][36])$/.test(tokens[3])) {
    return { ok: false, error: "Invalid FEN: en-passant square is invalid" };
  }
  if (/[^kKqQ-]/.test(tokens[2])) {
    return { ok: false, error: "Invalid FEN: castling availability is invalid" };
  }
  if (!/^(w|b)$/.test(tokens[1])) {
    return { ok: false, error: "Invalid FEN: side-to-move is invalid" };
  }
  const rows = tokens[0].split("/");
  if (rows.length !== 8) {
    return {
      ok: false,
      error: "Invalid FEN: piece data does not contain 8 '/'-delimited rows"
    };
  }
  for (let i = 0; i < rows.length; i++) {
    let sumFields = 0;
    let previousWasNumber = false;
    for (let k = 0; k < rows[i].length; k++) {
      if (isDigit(rows[i][k])) {
        if (previousWasNumber) {
          return {
            ok: false,
            error: "Invalid FEN: piece data is invalid (consecutive number)"
          };
        }
        sumFields += parseInt(rows[i][k], 10);
        previousWasNumber = true;
      } else {
        if (!/^[prnbqkPRNBQK]$/.test(rows[i][k])) {
          return {
            ok: false,
            error: "Invalid FEN: piece data is invalid (invalid piece)"
          };
        }
        sumFields += 1;
        previousWasNumber = false;
      }
    }
    if (sumFields !== 8) {
      return {
        ok: false,
        error: "Invalid FEN: piece data is invalid (too many squares in rank)"
      };
    }
  }
  if (tokens[3][1] == "3" && tokens[1] == "w" || tokens[3][1] == "6" && tokens[1] == "b") {
    return { ok: false, error: "Invalid FEN: illegal en-passant square" };
  }
  const kings = [
    { color: "white", regex: /K/g },
    { color: "black", regex: /k/g }
  ];
  for (const { color, regex } of kings) {
    if (!regex.test(tokens[0])) {
      return { ok: false, error: `Invalid FEN: missing ${color} king` };
    }
    if ((tokens[0].match(regex) || []).length > 1) {
      return { ok: false, error: `Invalid FEN: too many ${color} kings` };
    }
  }
  if (Array.from(rows[0] + rows[7]).some((char) => char.toUpperCase() === "P")) {
    return {
      ok: false,
      error: "Invalid FEN: some pawns are on the edge rows"
    };
  }
  return { ok: true };
}
function getDisambiguator(move, moves) {
  const from = move.from;
  const to = move.to;
  const piece = move.piece;
  let ambiguities = 0;
  let sameRank = 0;
  let sameFile = 0;
  for (let i = 0, len = moves.length; i < len; i++) {
    const ambigFrom = moves[i].from;
    const ambigTo = moves[i].to;
    const ambigPiece = moves[i].piece;
    if (piece === ambigPiece && from !== ambigFrom && to === ambigTo) {
      ambiguities++;
      if (rank(from) === rank(ambigFrom)) {
        sameRank++;
      }
      if (file(from) === file(ambigFrom)) {
        sameFile++;
      }
    }
  }
  if (ambiguities > 0) {
    if (sameRank > 0 && sameFile > 0) {
      return algebraic(from);
    } else if (sameFile > 0) {
      return algebraic(from).charAt(1);
    } else {
      return algebraic(from).charAt(0);
    }
  }
  return "";
}
function addMove(moves, color, from, to, piece, captured = void 0, flags = BITS.NORMAL) {
  const r = rank(to);
  if (piece === PAWN && (r === RANK_1 || r === RANK_8)) {
    for (let i = 0; i < PROMOTIONS.length; i++) {
      const promotion = PROMOTIONS[i];
      moves.push({
        color,
        from,
        to,
        piece,
        captured,
        promotion,
        flags: flags | BITS.PROMOTION
      });
    }
  } else {
    moves.push({
      color,
      from,
      to,
      piece,
      captured,
      flags
    });
  }
}
function inferPieceType(san) {
  let pieceType = san.charAt(0);
  if (pieceType >= "a" && pieceType <= "h") {
    const matches = san.match(/[a-h]\d.*[a-h]\d/);
    if (matches) {
      return void 0;
    }
    return PAWN;
  }
  pieceType = pieceType.toLowerCase();
  if (pieceType === "o") {
    return KING;
  }
  return pieceType;
}
function strippedSan(move) {
  return move.replace(/=/, "").replace(/[+#]?[?!]*$/, "");
}
var MASK64, rand, PIECE_KEYS, EP_KEYS, CASTLING_KEYS, SIDE_KEY, WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, DEFAULT_POSITION, Move, EMPTY, FLAGS, SQUARES, BITS, SEVEN_TAG_ROSTER, SUPLEMENTAL_TAGS, HEADER_TEMPLATE, Ox88, PAWN_OFFSETS, PIECE_OFFSETS, ATTACKS, RAYS, PIECE_MASKS, SYMBOLS, PROMOTIONS, RANK_1, RANK_2, RANK_7, RANK_8, SIDES, ROOKS, SECOND_RANK, SAN_NULLMOVE, Chess;
var init_chess = __esm({
  "vendor/chess.js"() {
    peg$subclass(peg$SyntaxError, Error);
    peg$SyntaxError.prototype.format = function(sources) {
      var str = "Error: " + this.message;
      if (this.location) {
        var src = null;
        var k;
        for (k = 0; k < sources.length; k++) {
          if (sources[k].source === this.location.source) {
            src = sources[k].text.split(/\r\n|\n|\r/g);
            break;
          }
        }
        var s = this.location.start;
        var offset_s = this.location.source && typeof this.location.source.offset === "function" ? this.location.source.offset(s) : s;
        var loc = this.location.source + ":" + offset_s.line + ":" + offset_s.column;
        if (src) {
          var e = this.location.end;
          var filler = peg$padEnd("", offset_s.line.toString().length, " ");
          var line = src[s.line - 1];
          var last = s.line === e.line ? e.column : line.length + 1;
          var hatLen = last - s.column || 1;
          str += "\n --> " + loc + "\n" + filler + " |\n" + offset_s.line + " | " + line + "\n" + filler + " | " + peg$padEnd("", s.column - 1, " ") + peg$padEnd("", hatLen, "^");
        } else {
          str += "\n at " + loc;
        }
      }
      return str;
    };
    peg$SyntaxError.buildMessage = function(expected, found) {
      var DESCRIBE_EXPECTATION_FNS = {
        literal: function(expectation) {
          return '"' + literalEscape(expectation.text) + '"';
        },
        class: function(expectation) {
          var escapedParts = expectation.parts.map(function(part) {
            return Array.isArray(part) ? classEscape(part[0]) + "-" + classEscape(part[1]) : classEscape(part);
          });
          return "[" + (expectation.inverted ? "^" : "") + escapedParts.join("") + "]";
        },
        any: function() {
          return "any character";
        },
        end: function() {
          return "end of input";
        },
        other: function(expectation) {
          return expectation.description;
        }
      };
      function hex(ch) {
        return ch.charCodeAt(0).toString(16).toUpperCase();
      }
      function literalEscape(s) {
        return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, function(ch) {
          return "\\x0" + hex(ch);
        }).replace(/[\x10-\x1F\x7F-\x9F]/g, function(ch) {
          return "\\x" + hex(ch);
        });
      }
      function classEscape(s) {
        return s.replace(/\\/g, "\\\\").replace(/\]/g, "\\]").replace(/\^/g, "\\^").replace(/-/g, "\\-").replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, function(ch) {
          return "\\x0" + hex(ch);
        }).replace(/[\x10-\x1F\x7F-\x9F]/g, function(ch) {
          return "\\x" + hex(ch);
        });
      }
      function describeExpectation(expectation) {
        return DESCRIBE_EXPECTATION_FNS[expectation.type](expectation);
      }
      function describeExpected(expected2) {
        var descriptions = expected2.map(describeExpectation);
        var i, j;
        descriptions.sort();
        if (descriptions.length > 0) {
          for (i = 1, j = 1; i < descriptions.length; i++) {
            if (descriptions[i - 1] !== descriptions[i]) {
              descriptions[j] = descriptions[i];
              j++;
            }
          }
          descriptions.length = j;
        }
        switch (descriptions.length) {
          case 1:
            return descriptions[0];
          case 2:
            return descriptions[0] + " or " + descriptions[1];
          default:
            return descriptions.slice(0, -1).join(", ") + ", or " + descriptions[descriptions.length - 1];
        }
      }
      function describeFound(found2) {
        return found2 ? '"' + literalEscape(found2) + '"' : "end of input";
      }
      return "Expected " + describeExpected(expected) + " but " + describeFound(found) + " found.";
    };
    MASK64 = 0xffffffffffffffffn;
    rand = xoroshiro128(0xa187eb39cdcaed8f31c4b365b102e01en);
    PIECE_KEYS = Array.from({ length: 2 }, () => Array.from({ length: 6 }, () => Array.from({ length: 128 }, () => rand())));
    EP_KEYS = Array.from({ length: 8 }, () => rand());
    CASTLING_KEYS = Array.from({ length: 16 }, () => rand());
    SIDE_KEY = rand();
    WHITE = "w";
    BLACK = "b";
    PAWN = "p";
    KNIGHT = "n";
    BISHOP = "b";
    ROOK = "r";
    QUEEN = "q";
    KING = "k";
    DEFAULT_POSITION = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    Move = class {
      color;
      from;
      to;
      piece;
      captured;
      promotion;
      /**
       * @deprecated This field is deprecated and will be removed in version 2.0.0.
       * Please use move descriptor functions instead: `isCapture`, `isPromotion`,
       * `isEnPassant`, `isKingsideCastle`, `isQueensideCastle`, `isCastle`, and
       * `isBigPawn`
       */
      flags;
      san;
      lan;
      before;
      after;
      constructor(chess, internal) {
        const { color, piece, from, to, flags, captured, promotion } = internal;
        const fromAlgebraic = algebraic(from);
        const toAlgebraic = algebraic(to);
        this.color = color;
        this.piece = piece;
        this.from = fromAlgebraic;
        this.to = toAlgebraic;
        this.san = chess["_moveToSan"](internal, chess["_moves"]({ legal: true }));
        this.lan = fromAlgebraic + toAlgebraic;
        this.before = chess.fen();
        chess["_makeMove"](internal);
        this.after = chess.fen();
        chess["_undoMove"]();
        this.flags = "";
        for (const flag in BITS) {
          if (BITS[flag] & flags) {
            this.flags += FLAGS[flag];
          }
        }
        if (captured) {
          this.captured = captured;
        }
        if (promotion) {
          this.promotion = promotion;
          this.lan += promotion;
        }
      }
      isCapture() {
        return this.flags.indexOf(FLAGS["CAPTURE"]) > -1;
      }
      isPromotion() {
        return this.flags.indexOf(FLAGS["PROMOTION"]) > -1;
      }
      isEnPassant() {
        return this.flags.indexOf(FLAGS["EP_CAPTURE"]) > -1;
      }
      isKingsideCastle() {
        return this.flags.indexOf(FLAGS["KSIDE_CASTLE"]) > -1;
      }
      isQueensideCastle() {
        return this.flags.indexOf(FLAGS["QSIDE_CASTLE"]) > -1;
      }
      isBigPawn() {
        return this.flags.indexOf(FLAGS["BIG_PAWN"]) > -1;
      }
    };
    EMPTY = -1;
    FLAGS = {
      NORMAL: "n",
      CAPTURE: "c",
      BIG_PAWN: "b",
      EP_CAPTURE: "e",
      PROMOTION: "p",
      KSIDE_CASTLE: "k",
      QSIDE_CASTLE: "q",
      NULL_MOVE: "-"
    };
    SQUARES = [
      "a8",
      "b8",
      "c8",
      "d8",
      "e8",
      "f8",
      "g8",
      "h8",
      "a7",
      "b7",
      "c7",
      "d7",
      "e7",
      "f7",
      "g7",
      "h7",
      "a6",
      "b6",
      "c6",
      "d6",
      "e6",
      "f6",
      "g6",
      "h6",
      "a5",
      "b5",
      "c5",
      "d5",
      "e5",
      "f5",
      "g5",
      "h5",
      "a4",
      "b4",
      "c4",
      "d4",
      "e4",
      "f4",
      "g4",
      "h4",
      "a3",
      "b3",
      "c3",
      "d3",
      "e3",
      "f3",
      "g3",
      "h3",
      "a2",
      "b2",
      "c2",
      "d2",
      "e2",
      "f2",
      "g2",
      "h2",
      "a1",
      "b1",
      "c1",
      "d1",
      "e1",
      "f1",
      "g1",
      "h1"
    ];
    BITS = {
      NORMAL: 1,
      CAPTURE: 2,
      BIG_PAWN: 4,
      EP_CAPTURE: 8,
      PROMOTION: 16,
      KSIDE_CASTLE: 32,
      QSIDE_CASTLE: 64,
      NULL_MOVE: 128
    };
    SEVEN_TAG_ROSTER = {
      Event: "?",
      Site: "?",
      Date: "????.??.??",
      Round: "?",
      White: "?",
      Black: "?",
      Result: "*"
    };
    SUPLEMENTAL_TAGS = {
      WhiteTitle: null,
      BlackTitle: null,
      WhiteElo: null,
      BlackElo: null,
      WhiteUSCF: null,
      BlackUSCF: null,
      WhiteNA: null,
      BlackNA: null,
      WhiteType: null,
      BlackType: null,
      EventDate: null,
      EventSponsor: null,
      Section: null,
      Stage: null,
      Board: null,
      Opening: null,
      Variation: null,
      SubVariation: null,
      ECO: null,
      NIC: null,
      Time: null,
      UTCTime: null,
      UTCDate: null,
      TimeControl: null,
      SetUp: null,
      FEN: null,
      Termination: null,
      Annotator: null,
      Mode: null,
      PlyCount: null
    };
    HEADER_TEMPLATE = {
      ...SEVEN_TAG_ROSTER,
      ...SUPLEMENTAL_TAGS
    };
    Ox88 = {
      a8: 0,
      b8: 1,
      c8: 2,
      d8: 3,
      e8: 4,
      f8: 5,
      g8: 6,
      h8: 7,
      a7: 16,
      b7: 17,
      c7: 18,
      d7: 19,
      e7: 20,
      f7: 21,
      g7: 22,
      h7: 23,
      a6: 32,
      b6: 33,
      c6: 34,
      d6: 35,
      e6: 36,
      f6: 37,
      g6: 38,
      h6: 39,
      a5: 48,
      b5: 49,
      c5: 50,
      d5: 51,
      e5: 52,
      f5: 53,
      g5: 54,
      h5: 55,
      a4: 64,
      b4: 65,
      c4: 66,
      d4: 67,
      e4: 68,
      f4: 69,
      g4: 70,
      h4: 71,
      a3: 80,
      b3: 81,
      c3: 82,
      d3: 83,
      e3: 84,
      f3: 85,
      g3: 86,
      h3: 87,
      a2: 96,
      b2: 97,
      c2: 98,
      d2: 99,
      e2: 100,
      f2: 101,
      g2: 102,
      h2: 103,
      a1: 112,
      b1: 113,
      c1: 114,
      d1: 115,
      e1: 116,
      f1: 117,
      g1: 118,
      h1: 119
    };
    PAWN_OFFSETS = {
      b: [16, 32, 17, 15],
      w: [-16, -32, -17, -15]
    };
    PIECE_OFFSETS = {
      n: [-18, -33, -31, -14, 18, 33, 31, 14],
      b: [-17, -15, 17, 15],
      r: [-16, 1, 16, -1],
      q: [-17, -16, -15, 1, 17, 16, 15, -1],
      k: [-17, -16, -15, 1, 17, 16, 15, -1]
    };
    ATTACKS = [
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      24,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      2,
      24,
      2,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      2,
      53,
      56,
      53,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      24,
      24,
      24,
      24,
      24,
      24,
      56,
      0,
      56,
      24,
      24,
      24,
      24,
      24,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      2,
      53,
      56,
      53,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      2,
      24,
      2,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      24,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      20,
      0,
      0,
      20,
      0,
      0,
      0,
      0,
      0,
      0,
      24,
      0,
      0,
      0,
      0,
      0,
      0,
      20
    ];
    RAYS = [
      17,
      0,
      0,
      0,
      0,
      0,
      0,
      16,
      0,
      0,
      0,
      0,
      0,
      0,
      15,
      0,
      0,
      17,
      0,
      0,
      0,
      0,
      0,
      16,
      0,
      0,
      0,
      0,
      0,
      15,
      0,
      0,
      0,
      0,
      17,
      0,
      0,
      0,
      0,
      16,
      0,
      0,
      0,
      0,
      15,
      0,
      0,
      0,
      0,
      0,
      0,
      17,
      0,
      0,
      0,
      16,
      0,
      0,
      0,
      15,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      17,
      0,
      0,
      16,
      0,
      0,
      15,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      17,
      0,
      16,
      0,
      15,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      17,
      16,
      15,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      -1,
      -1,
      -1,
      -1,
      -1,
      -1,
      -1,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      -15,
      -16,
      -17,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      -15,
      0,
      -16,
      0,
      -17,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      -15,
      0,
      0,
      -16,
      0,
      0,
      -17,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      -15,
      0,
      0,
      0,
      -16,
      0,
      0,
      0,
      -17,
      0,
      0,
      0,
      0,
      0,
      0,
      -15,
      0,
      0,
      0,
      0,
      -16,
      0,
      0,
      0,
      0,
      -17,
      0,
      0,
      0,
      0,
      -15,
      0,
      0,
      0,
      0,
      0,
      -16,
      0,
      0,
      0,
      0,
      0,
      -17,
      0,
      0,
      -15,
      0,
      0,
      0,
      0,
      0,
      0,
      -16,
      0,
      0,
      0,
      0,
      0,
      0,
      -17
    ];
    PIECE_MASKS = { p: 1, n: 2, b: 4, r: 8, q: 16, k: 32 };
    SYMBOLS = "pnbrqkPNBRQK";
    PROMOTIONS = [KNIGHT, BISHOP, ROOK, QUEEN];
    RANK_1 = 7;
    RANK_2 = 6;
    RANK_7 = 1;
    RANK_8 = 0;
    SIDES = {
      [KING]: BITS.KSIDE_CASTLE,
      [QUEEN]: BITS.QSIDE_CASTLE
    };
    ROOKS = {
      w: [
        { square: Ox88.a1, flag: BITS.QSIDE_CASTLE },
        { square: Ox88.h1, flag: BITS.KSIDE_CASTLE }
      ],
      b: [
        { square: Ox88.a8, flag: BITS.QSIDE_CASTLE },
        { square: Ox88.h8, flag: BITS.KSIDE_CASTLE }
      ]
    };
    SECOND_RANK = { b: RANK_7, w: RANK_2 };
    SAN_NULLMOVE = "--";
    Chess = class {
      _board = new Array(128);
      _turn = WHITE;
      _header = {};
      _kings = { w: EMPTY, b: EMPTY };
      _epSquare = -1;
      _halfMoves = 0;
      _moveNumber = 0;
      _history = [];
      _comments = {};
      _castling = { w: 0, b: 0 };
      _hash = 0n;
      // tracks number of times a position has been seen for repetition checking
      _positionCount = /* @__PURE__ */ new Map();
      constructor(fen = DEFAULT_POSITION, { skipValidation = false } = {}) {
        this.load(fen, { skipValidation });
      }
      clear({ preserveHeaders = false } = {}) {
        this._board = new Array(128);
        this._kings = { w: EMPTY, b: EMPTY };
        this._turn = WHITE;
        this._castling = { w: 0, b: 0 };
        this._epSquare = EMPTY;
        this._halfMoves = 0;
        this._moveNumber = 1;
        this._history = [];
        this._comments = {};
        this._header = preserveHeaders ? this._header : { ...HEADER_TEMPLATE };
        this._hash = this._computeHash();
        this._positionCount = /* @__PURE__ */ new Map();
        this._header["SetUp"] = null;
        this._header["FEN"] = null;
      }
      load(fen, { skipValidation = false, preserveHeaders = false } = {}) {
        let tokens = fen.split(/\s+/);
        if (tokens.length >= 2 && tokens.length < 6) {
          const adjustments = ["-", "-", "0", "1"];
          fen = tokens.concat(adjustments.slice(-(6 - tokens.length))).join(" ");
        }
        tokens = fen.split(/\s+/);
        if (!skipValidation) {
          const { ok, error } = validateFen(fen);
          if (!ok) {
            throw new Error(error);
          }
        }
        const position = tokens[0];
        let square = 0;
        this.clear({ preserveHeaders });
        for (let i = 0; i < position.length; i++) {
          const piece = position.charAt(i);
          if (piece === "/") {
            square += 8;
          } else if (isDigit(piece)) {
            square += parseInt(piece, 10);
          } else {
            const color = piece < "a" ? WHITE : BLACK;
            this._put({ type: piece.toLowerCase(), color }, algebraic(square));
            square++;
          }
        }
        this._turn = tokens[1];
        if (tokens[2].indexOf("K") > -1) {
          this._castling.w |= BITS.KSIDE_CASTLE;
        }
        if (tokens[2].indexOf("Q") > -1) {
          this._castling.w |= BITS.QSIDE_CASTLE;
        }
        if (tokens[2].indexOf("k") > -1) {
          this._castling.b |= BITS.KSIDE_CASTLE;
        }
        if (tokens[2].indexOf("q") > -1) {
          this._castling.b |= BITS.QSIDE_CASTLE;
        }
        this._epSquare = tokens[3] === "-" ? EMPTY : Ox88[tokens[3]];
        this._halfMoves = parseInt(tokens[4], 10);
        this._moveNumber = parseInt(tokens[5], 10);
        this._hash = this._computeHash();
        this._updateSetup(fen);
        this._incPositionCount();
      }
      fen({ forceEnpassantSquare = false } = {}) {
        let empty = 0;
        let fen = "";
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          if (this._board[i]) {
            if (empty > 0) {
              fen += empty;
              empty = 0;
            }
            const { color, type: piece } = this._board[i];
            fen += color === WHITE ? piece.toUpperCase() : piece.toLowerCase();
          } else {
            empty++;
          }
          if (i + 1 & 136) {
            if (empty > 0) {
              fen += empty;
            }
            if (i !== Ox88.h1) {
              fen += "/";
            }
            empty = 0;
            i += 8;
          }
        }
        let castling = "";
        if (this._castling[WHITE] & BITS.KSIDE_CASTLE) {
          castling += "K";
        }
        if (this._castling[WHITE] & BITS.QSIDE_CASTLE) {
          castling += "Q";
        }
        if (this._castling[BLACK] & BITS.KSIDE_CASTLE) {
          castling += "k";
        }
        if (this._castling[BLACK] & BITS.QSIDE_CASTLE) {
          castling += "q";
        }
        castling = castling || "-";
        let epSquare = "-";
        if (this._epSquare !== EMPTY) {
          if (forceEnpassantSquare) {
            epSquare = algebraic(this._epSquare);
          } else {
            const bigPawnSquare = this._epSquare + (this._turn === WHITE ? 16 : -16);
            const squares = [bigPawnSquare + 1, bigPawnSquare - 1];
            for (const square of squares) {
              if (square & 136) {
                continue;
              }
              const color = this._turn;
              if (this._board[square]?.color === color && this._board[square]?.type === PAWN) {
                this._makeMove({
                  color,
                  from: square,
                  to: this._epSquare,
                  piece: PAWN,
                  captured: PAWN,
                  flags: BITS.EP_CAPTURE
                });
                const isLegal = !this._isKingAttacked(color);
                this._undoMove();
                if (isLegal) {
                  epSquare = algebraic(this._epSquare);
                  break;
                }
              }
            }
          }
        }
        return [
          fen,
          this._turn,
          castling,
          epSquare,
          this._halfMoves,
          this._moveNumber
        ].join(" ");
      }
      _pieceKey(i) {
        if (!this._board[i]) {
          return 0n;
        }
        const { color, type } = this._board[i];
        const colorIndex = {
          w: 0,
          b: 1
        }[color];
        const typeIndex = {
          p: 0,
          n: 1,
          b: 2,
          r: 3,
          q: 4,
          k: 5
        }[type];
        return PIECE_KEYS[colorIndex][typeIndex][i];
      }
      _epKey() {
        return this._epSquare === EMPTY ? 0n : EP_KEYS[this._epSquare & 7];
      }
      _castlingKey() {
        const index = this._castling.w >> 5 | this._castling.b >> 3;
        return CASTLING_KEYS[index];
      }
      _computeHash() {
        let hash = 0n;
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          if (i & 136) {
            i += 7;
            continue;
          }
          if (this._board[i]) {
            hash ^= this._pieceKey(i);
          }
        }
        hash ^= this._epKey();
        hash ^= this._castlingKey();
        if (this._turn === "b") {
          hash ^= SIDE_KEY;
        }
        return hash;
      }
      /*
       * Called when the initial board setup is changed with put() or remove().
       * modifies the SetUp and FEN properties of the header object. If the FEN
       * is equal to the default position, the SetUp and FEN are deleted the setup
       * is only updated if history.length is zero, ie moves haven't been made.
       */
      _updateSetup(fen) {
        if (this._history.length > 0)
          return;
        if (fen !== DEFAULT_POSITION) {
          this._header["SetUp"] = "1";
          this._header["FEN"] = fen;
        } else {
          this._header["SetUp"] = null;
          this._header["FEN"] = null;
        }
      }
      reset() {
        this.load(DEFAULT_POSITION);
      }
      get(square) {
        return this._board[Ox88[square]];
      }
      findPiece(piece) {
        const squares = [];
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          if (i & 136) {
            i += 7;
            continue;
          }
          if (!this._board[i] || this._board[i]?.color !== piece.color) {
            continue;
          }
          if (this._board[i].color === piece.color && this._board[i].type === piece.type) {
            squares.push(algebraic(i));
          }
        }
        return squares;
      }
      put({ type, color }, square) {
        if (this._put({ type, color }, square)) {
          this._updateCastlingRights();
          this._updateEnPassantSquare();
          this._updateSetup(this.fen());
          return true;
        }
        return false;
      }
      _set(sq, piece) {
        this._hash ^= this._pieceKey(sq);
        this._board[sq] = piece;
        this._hash ^= this._pieceKey(sq);
      }
      _put({ type, color }, square) {
        if (SYMBOLS.indexOf(type.toLowerCase()) === -1) {
          return false;
        }
        if (!(square in Ox88)) {
          return false;
        }
        const sq = Ox88[square];
        if (type == KING && !(this._kings[color] == EMPTY || this._kings[color] == sq)) {
          return false;
        }
        const currentPieceOnSquare = this._board[sq];
        if (currentPieceOnSquare && currentPieceOnSquare.type === KING) {
          this._kings[currentPieceOnSquare.color] = EMPTY;
        }
        this._set(sq, { type, color });
        if (type === KING) {
          this._kings[color] = sq;
        }
        return true;
      }
      _clear(sq) {
        this._hash ^= this._pieceKey(sq);
        delete this._board[sq];
      }
      remove(square) {
        const piece = this.get(square);
        this._clear(Ox88[square]);
        if (piece && piece.type === KING) {
          this._kings[piece.color] = EMPTY;
        }
        this._updateCastlingRights();
        this._updateEnPassantSquare();
        this._updateSetup(this.fen());
        return piece;
      }
      _updateCastlingRights() {
        this._hash ^= this._castlingKey();
        const whiteKingInPlace = this._board[Ox88.e1]?.type === KING && this._board[Ox88.e1]?.color === WHITE;
        const blackKingInPlace = this._board[Ox88.e8]?.type === KING && this._board[Ox88.e8]?.color === BLACK;
        if (!whiteKingInPlace || this._board[Ox88.a1]?.type !== ROOK || this._board[Ox88.a1]?.color !== WHITE) {
          this._castling.w &= -65;
        }
        if (!whiteKingInPlace || this._board[Ox88.h1]?.type !== ROOK || this._board[Ox88.h1]?.color !== WHITE) {
          this._castling.w &= -33;
        }
        if (!blackKingInPlace || this._board[Ox88.a8]?.type !== ROOK || this._board[Ox88.a8]?.color !== BLACK) {
          this._castling.b &= -65;
        }
        if (!blackKingInPlace || this._board[Ox88.h8]?.type !== ROOK || this._board[Ox88.h8]?.color !== BLACK) {
          this._castling.b &= -33;
        }
        this._hash ^= this._castlingKey();
      }
      _updateEnPassantSquare() {
        if (this._epSquare === EMPTY) {
          return;
        }
        const startSquare = this._epSquare + (this._turn === WHITE ? -16 : 16);
        const currentSquare = this._epSquare + (this._turn === WHITE ? 16 : -16);
        const attackers = [currentSquare + 1, currentSquare - 1];
        if (this._board[startSquare] !== null || this._board[this._epSquare] !== null || this._board[currentSquare]?.color !== swapColor(this._turn) || this._board[currentSquare]?.type !== PAWN) {
          this._hash ^= this._epKey();
          this._epSquare = EMPTY;
          return;
        }
        const canCapture = (square) => !(square & 136) && this._board[square]?.color === this._turn && this._board[square]?.type === PAWN;
        if (!attackers.some(canCapture)) {
          this._hash ^= this._epKey();
          this._epSquare = EMPTY;
        }
      }
      _attacked(color, square, verbose) {
        const attackers = [];
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          if (i & 136) {
            i += 7;
            continue;
          }
          if (this._board[i] === void 0 || this._board[i].color !== color) {
            continue;
          }
          const piece = this._board[i];
          const difference = i - square;
          if (difference === 0) {
            continue;
          }
          const index = difference + 119;
          if (ATTACKS[index] & PIECE_MASKS[piece.type]) {
            if (piece.type === PAWN) {
              if (difference > 0 && piece.color === WHITE || difference <= 0 && piece.color === BLACK) {
                if (!verbose) {
                  return true;
                } else {
                  attackers.push(algebraic(i));
                }
              }
              continue;
            }
            if (piece.type === "n" || piece.type === "k") {
              if (!verbose) {
                return true;
              } else {
                attackers.push(algebraic(i));
                continue;
              }
            }
            const offset = RAYS[index];
            let j = i + offset;
            let blocked = false;
            while (j !== square) {
              if (this._board[j] != null) {
                blocked = true;
                break;
              }
              j += offset;
            }
            if (!blocked) {
              if (!verbose) {
                return true;
              } else {
                attackers.push(algebraic(i));
                continue;
              }
            }
          }
        }
        if (verbose) {
          return attackers;
        } else {
          return false;
        }
      }
      attackers(square, attackedBy) {
        if (!attackedBy) {
          return this._attacked(this._turn, Ox88[square], true);
        } else {
          return this._attacked(attackedBy, Ox88[square], true);
        }
      }
      _isKingAttacked(color) {
        const square = this._kings[color];
        return square === -1 ? false : this._attacked(swapColor(color), square);
      }
      hash() {
        return this._hash.toString(16);
      }
      isAttacked(square, attackedBy) {
        return this._attacked(attackedBy, Ox88[square]);
      }
      isCheck() {
        return this._isKingAttacked(this._turn);
      }
      inCheck() {
        return this.isCheck();
      }
      isCheckmate() {
        return this.isCheck() && this._moves().length === 0;
      }
      isStalemate() {
        return !this.isCheck() && this._moves().length === 0;
      }
      isInsufficientMaterial() {
        const pieces = {
          b: 0,
          n: 0,
          r: 0,
          q: 0,
          k: 0,
          p: 0
        };
        const bishops = [];
        let numPieces = 0;
        let squareColor = 0;
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          squareColor = (squareColor + 1) % 2;
          if (i & 136) {
            i += 7;
            continue;
          }
          const piece = this._board[i];
          if (piece) {
            pieces[piece.type] = piece.type in pieces ? pieces[piece.type] + 1 : 1;
            if (piece.type === BISHOP) {
              bishops.push(squareColor);
            }
            numPieces++;
          }
        }
        if (numPieces === 2) {
          return true;
        } else if (
          // k vs. kn .... or .... k vs. kb
          numPieces === 3 && (pieces[BISHOP] === 1 || pieces[KNIGHT] === 1)
        ) {
          return true;
        } else if (numPieces === pieces[BISHOP] + 2) {
          let sum = 0;
          const len = bishops.length;
          for (let i = 0; i < len; i++) {
            sum += bishops[i];
          }
          if (sum === 0 || sum === len) {
            return true;
          }
        }
        return false;
      }
      isThreefoldRepetition() {
        return this._getPositionCount(this._hash) >= 3;
      }
      isDrawByFiftyMoves() {
        return this._halfMoves >= 100;
      }
      isDraw() {
        return this.isDrawByFiftyMoves() || this.isStalemate() || this.isInsufficientMaterial() || this.isThreefoldRepetition();
      }
      isGameOver() {
        return this.isCheckmate() || this.isDraw();
      }
      moves({ verbose = false, square = void 0, piece = void 0 } = {}) {
        const moves = this._moves({ square, piece });
        if (verbose) {
          return moves.map((move) => new Move(this, move));
        } else {
          return moves.map((move) => this._moveToSan(move, moves));
        }
      }
      _moves({ legal = true, piece = void 0, square = void 0 } = {}) {
        const forSquare = square ? square.toLowerCase() : void 0;
        const forPiece = piece?.toLowerCase();
        const moves = [];
        const us = this._turn;
        const them = swapColor(us);
        let firstSquare = Ox88.a8;
        let lastSquare = Ox88.h1;
        let singleSquare = false;
        if (forSquare) {
          if (!(forSquare in Ox88)) {
            return [];
          } else {
            firstSquare = lastSquare = Ox88[forSquare];
            singleSquare = true;
          }
        }
        for (let from = firstSquare; from <= lastSquare; from++) {
          if (from & 136) {
            from += 7;
            continue;
          }
          if (!this._board[from] || this._board[from].color === them) {
            continue;
          }
          const { type } = this._board[from];
          let to;
          if (type === PAWN) {
            if (forPiece && forPiece !== type)
              continue;
            to = from + PAWN_OFFSETS[us][0];
            if (!this._board[to]) {
              addMove(moves, us, from, to, PAWN);
              to = from + PAWN_OFFSETS[us][1];
              if (SECOND_RANK[us] === rank(from) && !this._board[to]) {
                addMove(moves, us, from, to, PAWN, void 0, BITS.BIG_PAWN);
              }
            }
            for (let j = 2; j < 4; j++) {
              to = from + PAWN_OFFSETS[us][j];
              if (to & 136)
                continue;
              if (this._board[to]?.color === them) {
                addMove(moves, us, from, to, PAWN, this._board[to].type, BITS.CAPTURE);
              } else if (to === this._epSquare) {
                addMove(moves, us, from, to, PAWN, PAWN, BITS.EP_CAPTURE);
              }
            }
          } else {
            if (forPiece && forPiece !== type)
              continue;
            for (let j = 0, len = PIECE_OFFSETS[type].length; j < len; j++) {
              const offset = PIECE_OFFSETS[type][j];
              to = from;
              while (true) {
                to += offset;
                if (to & 136)
                  break;
                if (!this._board[to]) {
                  addMove(moves, us, from, to, type);
                } else {
                  if (this._board[to].color === us)
                    break;
                  addMove(moves, us, from, to, type, this._board[to].type, BITS.CAPTURE);
                  break;
                }
                if (type === KNIGHT || type === KING)
                  break;
              }
            }
          }
        }
        if (forPiece === void 0 || forPiece === KING) {
          if (!singleSquare || lastSquare === this._kings[us]) {
            if (this._castling[us] & BITS.KSIDE_CASTLE) {
              const castlingFrom = this._kings[us];
              const castlingTo = castlingFrom + 2;
              if (!this._board[castlingFrom + 1] && !this._board[castlingTo] && !this._attacked(them, this._kings[us]) && !this._attacked(them, castlingFrom + 1) && !this._attacked(them, castlingTo)) {
                addMove(moves, us, this._kings[us], castlingTo, KING, void 0, BITS.KSIDE_CASTLE);
              }
            }
            if (this._castling[us] & BITS.QSIDE_CASTLE) {
              const castlingFrom = this._kings[us];
              const castlingTo = castlingFrom - 2;
              if (!this._board[castlingFrom - 1] && !this._board[castlingFrom - 2] && !this._board[castlingFrom - 3] && !this._attacked(them, this._kings[us]) && !this._attacked(them, castlingFrom - 1) && !this._attacked(them, castlingTo)) {
                addMove(moves, us, this._kings[us], castlingTo, KING, void 0, BITS.QSIDE_CASTLE);
              }
            }
          }
        }
        if (!legal || this._kings[us] === -1) {
          return moves;
        }
        const legalMoves = [];
        for (let i = 0, len = moves.length; i < len; i++) {
          this._makeMove(moves[i]);
          if (!this._isKingAttacked(us)) {
            legalMoves.push(moves[i]);
          }
          this._undoMove();
        }
        return legalMoves;
      }
      move(move, { strict = false } = {}) {
        let moveObj = null;
        if (typeof move === "string") {
          moveObj = this._moveFromSan(move, strict);
        } else if (move === null) {
          moveObj = this._moveFromSan(SAN_NULLMOVE, strict);
        } else if (typeof move === "object") {
          const moves = this._moves();
          for (let i = 0, len = moves.length; i < len; i++) {
            if (move.from === algebraic(moves[i].from) && move.to === algebraic(moves[i].to) && (!("promotion" in moves[i]) || move.promotion === moves[i].promotion)) {
              moveObj = moves[i];
              break;
            }
          }
        }
        if (!moveObj) {
          if (typeof move === "string") {
            throw new Error(`Invalid move: ${move}`);
          } else {
            throw new Error(`Invalid move: ${JSON.stringify(move)}`);
          }
        }
        if (this.isCheck() && moveObj.flags & BITS.NULL_MOVE) {
          throw new Error("Null move not allowed when in check");
        }
        const prettyMove = new Move(this, moveObj);
        this._makeMove(moveObj);
        this._incPositionCount();
        return prettyMove;
      }
      _push(move) {
        this._history.push({
          move,
          kings: { b: this._kings.b, w: this._kings.w },
          turn: this._turn,
          castling: { b: this._castling.b, w: this._castling.w },
          epSquare: this._epSquare,
          halfMoves: this._halfMoves,
          moveNumber: this._moveNumber
        });
      }
      _movePiece(from, to) {
        this._hash ^= this._pieceKey(from);
        this._board[to] = this._board[from];
        delete this._board[from];
        this._hash ^= this._pieceKey(to);
      }
      _makeMove(move) {
        const us = this._turn;
        const them = swapColor(us);
        this._push(move);
        if (move.flags & BITS.NULL_MOVE) {
          if (us === BLACK) {
            this._moveNumber++;
          }
          this._halfMoves++;
          this._turn = them;
          this._epSquare = EMPTY;
          return;
        }
        this._hash ^= this._epKey();
        this._hash ^= this._castlingKey();
        if (move.captured) {
          this._hash ^= this._pieceKey(move.to);
        }
        this._movePiece(move.from, move.to);
        if (move.flags & BITS.EP_CAPTURE) {
          if (this._turn === BLACK) {
            this._clear(move.to - 16);
          } else {
            this._clear(move.to + 16);
          }
        }
        if (move.promotion) {
          this._clear(move.to);
          this._set(move.to, { type: move.promotion, color: us });
        }
        if (this._board[move.to].type === KING) {
          this._kings[us] = move.to;
          if (move.flags & BITS.KSIDE_CASTLE) {
            const castlingTo = move.to - 1;
            const castlingFrom = move.to + 1;
            this._movePiece(castlingFrom, castlingTo);
          } else if (move.flags & BITS.QSIDE_CASTLE) {
            const castlingTo = move.to + 1;
            const castlingFrom = move.to - 2;
            this._movePiece(castlingFrom, castlingTo);
          }
          this._castling[us] = 0;
        }
        if (this._castling[us]) {
          for (let i = 0, len = ROOKS[us].length; i < len; i++) {
            if (move.from === ROOKS[us][i].square && this._castling[us] & ROOKS[us][i].flag) {
              this._castling[us] ^= ROOKS[us][i].flag;
              break;
            }
          }
        }
        if (this._castling[them]) {
          for (let i = 0, len = ROOKS[them].length; i < len; i++) {
            if (move.to === ROOKS[them][i].square && this._castling[them] & ROOKS[them][i].flag) {
              this._castling[them] ^= ROOKS[them][i].flag;
              break;
            }
          }
        }
        this._hash ^= this._castlingKey();
        if (move.flags & BITS.BIG_PAWN) {
          let epSquare;
          if (us === BLACK) {
            epSquare = move.to - 16;
          } else {
            epSquare = move.to + 16;
          }
          if (!(move.to - 1 & 136) && this._board[move.to - 1]?.type === PAWN && this._board[move.to - 1]?.color === them || !(move.to + 1 & 136) && this._board[move.to + 1]?.type === PAWN && this._board[move.to + 1]?.color === them) {
            this._epSquare = epSquare;
            this._hash ^= this._epKey();
          } else {
            this._epSquare = EMPTY;
          }
        } else {
          this._epSquare = EMPTY;
        }
        if (move.piece === PAWN) {
          this._halfMoves = 0;
        } else if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
          this._halfMoves = 0;
        } else {
          this._halfMoves++;
        }
        if (us === BLACK) {
          this._moveNumber++;
        }
        this._turn = them;
        this._hash ^= SIDE_KEY;
      }
      undo() {
        const hash = this._hash;
        const move = this._undoMove();
        if (move) {
          const prettyMove = new Move(this, move);
          this._decPositionCount(hash);
          return prettyMove;
        }
        return null;
      }
      _undoMove() {
        const old = this._history.pop();
        if (old === void 0) {
          return null;
        }
        this._hash ^= this._epKey();
        this._hash ^= this._castlingKey();
        const move = old.move;
        this._kings = old.kings;
        this._turn = old.turn;
        this._castling = old.castling;
        this._epSquare = old.epSquare;
        this._halfMoves = old.halfMoves;
        this._moveNumber = old.moveNumber;
        this._hash ^= this._epKey();
        this._hash ^= this._castlingKey();
        this._hash ^= SIDE_KEY;
        const us = this._turn;
        const them = swapColor(us);
        if (move.flags & BITS.NULL_MOVE) {
          return move;
        }
        this._movePiece(move.to, move.from);
        if (move.piece) {
          this._clear(move.from);
          this._set(move.from, { type: move.piece, color: us });
        }
        if (move.captured) {
          if (move.flags & BITS.EP_CAPTURE) {
            let index;
            if (us === BLACK) {
              index = move.to - 16;
            } else {
              index = move.to + 16;
            }
            this._set(index, { type: PAWN, color: them });
          } else {
            this._set(move.to, { type: move.captured, color: them });
          }
        }
        if (move.flags & (BITS.KSIDE_CASTLE | BITS.QSIDE_CASTLE)) {
          let castlingTo, castlingFrom;
          if (move.flags & BITS.KSIDE_CASTLE) {
            castlingTo = move.to + 1;
            castlingFrom = move.to - 1;
          } else {
            castlingTo = move.to - 2;
            castlingFrom = move.to + 1;
          }
          this._movePiece(castlingFrom, castlingTo);
        }
        return move;
      }
      pgn({ newline = "\n", maxWidth = 0 } = {}) {
        const result = [];
        let headerExists = false;
        for (const i in this._header) {
          const headerTag = this._header[i];
          if (headerTag)
            result.push(`[${i} "${this._header[i]}"]` + newline);
          headerExists = true;
        }
        if (headerExists && this._history.length) {
          result.push(newline);
        }
        const appendComment = (moveString2) => {
          const comment = this._comments[this.fen()];
          if (typeof comment !== "undefined") {
            const delimiter = moveString2.length > 0 ? " " : "";
            moveString2 = `${moveString2}${delimiter}{${comment}}`;
          }
          return moveString2;
        };
        const reversedHistory = [];
        while (this._history.length > 0) {
          reversedHistory.push(this._undoMove());
        }
        const moves = [];
        let moveString = "";
        if (reversedHistory.length === 0) {
          moves.push(appendComment(""));
        }
        while (reversedHistory.length > 0) {
          moveString = appendComment(moveString);
          const move = reversedHistory.pop();
          if (!move) {
            break;
          }
          if (!this._history.length && move.color === "b") {
            const prefix = `${this._moveNumber}. ...`;
            moveString = moveString ? `${moveString} ${prefix}` : prefix;
          } else if (move.color === "w") {
            if (moveString.length) {
              moves.push(moveString);
            }
            moveString = this._moveNumber + ".";
          }
          moveString = moveString + " " + this._moveToSan(move, this._moves({ legal: true }));
          this._makeMove(move);
        }
        if (moveString.length) {
          moves.push(appendComment(moveString));
        }
        moves.push(this._header.Result || "*");
        if (maxWidth === 0) {
          return result.join("") + moves.join(" ");
        }
        const strip = function() {
          if (result.length > 0 && result[result.length - 1] === " ") {
            result.pop();
            return true;
          }
          return false;
        };
        const wrapComment = function(width, move) {
          for (const token of move.split(" ")) {
            if (!token) {
              continue;
            }
            if (width + token.length > maxWidth) {
              while (strip()) {
                width--;
              }
              result.push(newline);
              width = 0;
            }
            result.push(token);
            width += token.length;
            result.push(" ");
            width++;
          }
          if (strip()) {
            width--;
          }
          return width;
        };
        let currentWidth = 0;
        for (let i = 0; i < moves.length; i++) {
          if (currentWidth + moves[i].length > maxWidth) {
            if (moves[i].includes("{")) {
              currentWidth = wrapComment(currentWidth, moves[i]);
              continue;
            }
          }
          if (currentWidth + moves[i].length > maxWidth && i !== 0) {
            if (result[result.length - 1] === " ") {
              result.pop();
            }
            result.push(newline);
            currentWidth = 0;
          } else if (i !== 0) {
            result.push(" ");
            currentWidth++;
          }
          result.push(moves[i]);
          currentWidth += moves[i].length;
        }
        return result.join("");
      }
      /**
       * @deprecated Use `setHeader` and `getHeaders` instead. This method will return null header tags (which is not what you want)
       */
      header(...args) {
        for (let i = 0; i < args.length; i += 2) {
          if (typeof args[i] === "string" && typeof args[i + 1] === "string") {
            this._header[args[i]] = args[i + 1];
          }
        }
        return this._header;
      }
      // TODO: value validation per spec
      setHeader(key2, value) {
        this._header[key2] = value ?? SEVEN_TAG_ROSTER[key2] ?? null;
        return this.getHeaders();
      }
      removeHeader(key2) {
        if (key2 in this._header) {
          this._header[key2] = SEVEN_TAG_ROSTER[key2] || null;
          return true;
        }
        return false;
      }
      // return only non-null headers (omit placemarker nulls)
      getHeaders() {
        const nonNullHeaders = {};
        for (const [key2, value] of Object.entries(this._header)) {
          if (value !== null) {
            nonNullHeaders[key2] = value;
          }
        }
        return nonNullHeaders;
      }
      loadPgn(pgn2, { strict = false, newlineChar = "\r?\n" } = {}) {
        if (newlineChar !== "\r?\n") {
          pgn2 = pgn2.replace(new RegExp(newlineChar, "g"), "\n");
        }
        const parsedPgn = peg$parse(pgn2);
        this.reset();
        const headers = parsedPgn.headers;
        let fen = "";
        for (const key2 in headers) {
          if (key2.toLowerCase() === "fen") {
            fen = headers[key2];
          }
          this.header(key2, headers[key2]);
        }
        if (!strict) {
          if (fen) {
            this.load(fen, { preserveHeaders: true });
          }
        } else {
          if (headers["SetUp"] === "1") {
            if (!("FEN" in headers)) {
              throw new Error("Invalid PGN: FEN tag must be supplied with SetUp tag");
            }
            this.load(headers["FEN"], { preserveHeaders: true });
          }
        }
        let node2 = parsedPgn.root;
        while (node2) {
          if (node2.move) {
            const move = this._moveFromSan(node2.move, strict);
            if (move == null) {
              throw new Error(`Invalid move in PGN: ${node2.move}`);
            } else {
              this._makeMove(move);
              this._incPositionCount();
            }
          }
          if (node2.comment !== void 0) {
            this._comments[this.fen()] = node2.comment;
          }
          node2 = node2.variations[0];
        }
        const result = parsedPgn.result;
        if (result && Object.keys(this._header).length && this._header["Result"] !== result) {
          this.setHeader("Result", result);
        }
      }
      /*
       * Convert a move from 0x88 coordinates to Standard Algebraic Notation
       * (SAN)
       *
       * @param {boolean} strict Use the strict SAN parser. It will throw errors
       * on overly disambiguated moves (see below):
       *
       * r1bqkbnr/ppp2ppp/2n5/1B1pP3/4P3/8/PPPP2PP/RNBQK1NR b KQkq - 2 4
       * 4. ... Nge7 is overly disambiguated because the knight on c6 is pinned
       * 4. ... Ne7 is technically the valid SAN
       */
      _moveToSan(move, moves) {
        let output = "";
        if (move.flags & BITS.KSIDE_CASTLE) {
          output = "O-O";
        } else if (move.flags & BITS.QSIDE_CASTLE) {
          output = "O-O-O";
        } else if (move.flags & BITS.NULL_MOVE) {
          return SAN_NULLMOVE;
        } else {
          if (move.piece !== PAWN) {
            const disambiguator = getDisambiguator(move, moves);
            output += move.piece.toUpperCase() + disambiguator;
          }
          if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
            if (move.piece === PAWN) {
              output += algebraic(move.from)[0];
            }
            output += "x";
          }
          output += algebraic(move.to);
          if (move.promotion) {
            output += "=" + move.promotion.toUpperCase();
          }
        }
        this._makeMove(move);
        if (this.isCheck()) {
          if (this.isCheckmate()) {
            output += "#";
          } else {
            output += "+";
          }
        }
        this._undoMove();
        return output;
      }
      // convert a move from Standard Algebraic Notation (SAN) to 0x88 coordinates
      _moveFromSan(move, strict = false) {
        let cleanMove = strippedSan(move);
        if (!strict) {
          if (cleanMove === "0-0") {
            cleanMove = "O-O";
          } else if (cleanMove === "0-0-0") {
            cleanMove = "O-O-O";
          }
        }
        if (cleanMove == SAN_NULLMOVE) {
          const res = {
            color: this._turn,
            from: 0,
            to: 0,
            piece: "k",
            flags: BITS.NULL_MOVE
          };
          return res;
        }
        let pieceType = inferPieceType(cleanMove);
        let moves = this._moves({ legal: true, piece: pieceType });
        for (let i = 0, len = moves.length; i < len; i++) {
          if (cleanMove === strippedSan(this._moveToSan(moves[i], moves))) {
            return moves[i];
          }
        }
        if (strict) {
          return null;
        }
        let piece = void 0;
        let matches = void 0;
        let from = void 0;
        let to = void 0;
        let promotion = void 0;
        let overlyDisambiguated = false;
        matches = cleanMove.match(/([pnbrqkPNBRQK])?([a-h][1-8])x?-?([a-h][1-8])([qrbnQRBN])?/);
        if (matches) {
          piece = matches[1];
          from = matches[2];
          to = matches[3];
          promotion = matches[4];
          if (from.length == 1) {
            overlyDisambiguated = true;
          }
        } else {
          matches = cleanMove.match(/([pnbrqkPNBRQK])?([a-h]?[1-8]?)x?-?([a-h][1-8])([qrbnQRBN])?/);
          if (matches) {
            piece = matches[1];
            from = matches[2];
            to = matches[3];
            promotion = matches[4];
            if (from.length == 1) {
              overlyDisambiguated = true;
            }
          }
        }
        pieceType = inferPieceType(cleanMove);
        moves = this._moves({
          legal: true,
          piece: piece ? piece : pieceType
        });
        if (!to) {
          return null;
        }
        for (let i = 0, len = moves.length; i < len; i++) {
          if (!from) {
            if (cleanMove === strippedSan(this._moveToSan(moves[i], moves)).replace("x", "")) {
              return moves[i];
            }
          } else if ((!piece || piece.toLowerCase() == moves[i].piece) && Ox88[from] == moves[i].from && Ox88[to] == moves[i].to && (!promotion || promotion.toLowerCase() == moves[i].promotion)) {
            return moves[i];
          } else if (overlyDisambiguated) {
            const square = algebraic(moves[i].from);
            if ((!piece || piece.toLowerCase() == moves[i].piece) && Ox88[to] == moves[i].to && (from == square[0] || from == square[1]) && (!promotion || promotion.toLowerCase() == moves[i].promotion)) {
              return moves[i];
            }
          }
        }
        return null;
      }
      ascii() {
        let s = "   +------------------------+\n";
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          if (file(i) === 0) {
            s += " " + "87654321"[rank(i)] + " |";
          }
          if (this._board[i]) {
            const piece = this._board[i].type;
            const color = this._board[i].color;
            const symbol = color === WHITE ? piece.toUpperCase() : piece.toLowerCase();
            s += " " + symbol + " ";
          } else {
            s += " . ";
          }
          if (i + 1 & 136) {
            s += "|\n";
            i += 8;
          }
        }
        s += "   +------------------------+\n";
        s += "     a  b  c  d  e  f  g  h";
        return s;
      }
      perft(depth) {
        const moves = this._moves({ legal: false });
        let nodes = 0;
        const color = this._turn;
        for (let i = 0, len = moves.length; i < len; i++) {
          this._makeMove(moves[i]);
          if (!this._isKingAttacked(color)) {
            if (depth - 1 > 0) {
              nodes += this.perft(depth - 1);
            } else {
              nodes++;
            }
          }
          this._undoMove();
        }
        return nodes;
      }
      setTurn(color) {
        if (this._turn == color) {
          return false;
        }
        this.move("--");
        return true;
      }
      turn() {
        return this._turn;
      }
      board() {
        const output = [];
        let row = [];
        for (let i = Ox88.a8; i <= Ox88.h1; i++) {
          if (this._board[i] == null) {
            row.push(null);
          } else {
            row.push({
              square: algebraic(i),
              type: this._board[i].type,
              color: this._board[i].color
            });
          }
          if (i + 1 & 136) {
            output.push(row);
            row = [];
            i += 8;
          }
        }
        return output;
      }
      squareColor(square) {
        if (square in Ox88) {
          const sq = Ox88[square];
          return (rank(sq) + file(sq)) % 2 === 0 ? "light" : "dark";
        }
        return null;
      }
      history({ verbose = false } = {}) {
        const reversedHistory = [];
        const moveHistory = [];
        while (this._history.length > 0) {
          reversedHistory.push(this._undoMove());
        }
        while (true) {
          const move = reversedHistory.pop();
          if (!move) {
            break;
          }
          if (verbose) {
            moveHistory.push(new Move(this, move));
          } else {
            moveHistory.push(this._moveToSan(move, this._moves()));
          }
          this._makeMove(move);
        }
        return moveHistory;
      }
      /*
       * Keeps track of position occurrence counts for the purpose of repetition
       * checking. Old positions are removed from the map if their counts are reduced to 0.
       */
      _getPositionCount(hash) {
        return this._positionCount.get(hash) ?? 0;
      }
      _incPositionCount() {
        this._positionCount.set(this._hash, (this._positionCount.get(this._hash) ?? 0) + 1);
      }
      _decPositionCount(hash) {
        const currentCount = this._positionCount.get(hash) ?? 0;
        if (currentCount === 1) {
          this._positionCount.delete(hash);
        } else {
          this._positionCount.set(hash, currentCount - 1);
        }
      }
      _pruneComments() {
        const reversedHistory = [];
        const currentComments = {};
        const copyComment = (fen) => {
          if (fen in this._comments) {
            currentComments[fen] = this._comments[fen];
          }
        };
        while (this._history.length > 0) {
          reversedHistory.push(this._undoMove());
        }
        copyComment(this.fen());
        while (true) {
          const move = reversedHistory.pop();
          if (!move) {
            break;
          }
          this._makeMove(move);
          copyComment(this.fen());
        }
        this._comments = currentComments;
      }
      getComment() {
        return this._comments[this.fen()];
      }
      setComment(comment) {
        this._comments[this.fen()] = comment.replace("{", "[").replace("}", "]");
      }
      /**
       * @deprecated Renamed to `removeComment` for consistency
       */
      deleteComment() {
        return this.removeComment();
      }
      removeComment() {
        const comment = this._comments[this.fen()];
        delete this._comments[this.fen()];
        return comment;
      }
      getComments() {
        this._pruneComments();
        return Object.keys(this._comments).map((fen) => {
          return { fen, comment: this._comments[fen] };
        });
      }
      /**
       * @deprecated Renamed to `removeComments` for consistency
       */
      deleteComments() {
        return this.removeComments();
      }
      removeComments() {
        this._pruneComments();
        return Object.keys(this._comments).map((fen) => {
          const comment = this._comments[fen];
          delete this._comments[fen];
          return { fen, comment };
        });
      }
      setCastlingRights(color, rights) {
        for (const side of [KING, QUEEN]) {
          if (rights[side] !== void 0) {
            if (rights[side]) {
              this._castling[color] |= SIDES[side];
            } else {
              this._castling[color] &= ~SIDES[side];
            }
          }
        }
        this._updateCastlingRights();
        const result = this.getCastlingRights(color);
        return (rights[KING] === void 0 || rights[KING] === result[KING]) && (rights[QUEEN] === void 0 || rights[QUEEN] === result[QUEEN]);
      }
      getCastlingRights(color) {
        return {
          [KING]: (this._castling[color] & SIDES[KING]) !== 0,
          [QUEEN]: (this._castling[color] & SIDES[QUEEN]) !== 0
        };
      }
      moveNumber() {
        return this._moveNumber;
      }
    };
  }
});

// functions/chess-tournament.cjs
var require_chess_tournament = __commonJS({
  "functions/chess-tournament.cjs"(exports, module) {
    "use strict";
    var { Chess: Chess2 } = (init_chess(), __toCommonJS(chess_exports));
    function matchId(year, round, index) {
      return `${year}-r${round}-m${index}`;
    }
    function matchTime(year, round, index) {
      const starts = [10, 17, 21, 23, 24, 25, 26];
      return Date.UTC(year, 6, starts[round] + Math.floor(index / 10), 10 + index % 10);
    }
    function tournamentWindow(year) {
      return { opens: Date.UTC(year, 5, 1) - 72e5, closes: Date.UTC(year, 6, 1) - 72e5 };
    }
    function replay(g) {
      const board = new Chess2();
      for (const m of g.moves || []) board.move(m);
      return board;
    }
    function adjudicate(g, now) {
      if (g.status !== "active") return g;
      const side = g.turn === "w" ? "whiteMs" : "blackMs", remaining = g[side] - (now - g.lastAt);
      if (remaining > 0) return g;
      return { ...g, [side]: 0, status: "done", winner: g.turn === "w" ? g.blackUid : g.whiteUid, result: "timeout", finishedAt: now };
    }
    function installChess({ exports: exports2, wrap, db, admin, member, key: key2, timestamp, getAuth, HttpsError }) {
      const fail = (m) => {
        throw new HttpsError("failed-precondition", m);
      };
      async function ensure(year) {
        const ref = db.doc(`chessTournaments/${year}`), w = tournamentWindow(year);
        await db.runTransaction(async (tx) => {
          if ((await tx.get(ref)).exists) return;
          tx.create(ref, { year, status: "registration", entrants: [], opensAt: w.opens, closesAt: w.closes, createdAt: timestamp() });
        });
      }
      async function prepare(year) {
        const ref = db.doc(`chessTournaments/${year}`);
        await db.runTransaction(async (tx) => {
          const c = (await tx.get(ref)).data();
          if (!c || c.status === "scheduled" || c.status === "finished" || Date.now() < c.closesAt) return;
          if (c.entrants.length !== 128) return;
          for (let round = 0; round < 7; round++) for (let i = 0; i < 64 / 2 ** round; i++) {
            const white = round === 0 ? c.entrants[2 * i] : null, black = round === 0 ? c.entrants[2 * i + 1] : null;
            tx.create(db.doc(`chessGames/${matchId(year, round, i)}`), { year, round, index: i, status: "waiting", resolvedSeats: round === 0, whiteUid: white?.uid || null, blackUid: black?.uid || null, whiteName: white?.name || "", blackName: black?.name || "", whitePhoto: white?.photo || "", blackPhoto: black?.photo || "", checkedIn: [], startsAt: matchTime(year, round, i), fen: new Chess2().fen(), moves: [], turn: "w", whiteMs: 18e5, blackMs: 18e5, tiebreak: false });
          }
          tx.update(ref, { status: "scheduled", preparedAt: timestamp() });
        });
      }
      exports2.enterChessTournament = wrap(async (r) => {
        const { id } = await member(r), year = Number(r.data?.year);
        if (!Number.isInteger(year) || year < 2026 || year > 2100) fail("\u0633\u0646\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
        await ensure(year);
        const u = await getAuth().getUser(id), ref = db.doc(`chessTournaments/${year}`);
        await db.runTransaction(async (tx) => {
          const c = (await tx.get(ref)).data(), now = Date.now();
          if (c.status !== "registration" || now < c.opensAt || now >= c.closesAt) fail("\u0627\u0644\u062A\u0642\u062F\u064A\u0645 \u0645\u0646 \u0661 \u0625\u0644\u0649 \u0663\u0660 \u064A\u0648\u0646\u064A\u0648");
          if (c.entrants.some((e) => e.uid === id)) return;
          if (c.entrants.length >= 128) fail("\u0627\u0643\u062A\u0645\u0644 \u0639\u062F\u062F \u0661\u0662\u0668 \u0644\u0627\u0639\u0628\u064B\u0627");
          tx.update(ref, { entrants: [...c.entrants, { uid: id, name: u.displayName || "\u0639\u0636\u0648 \u0645\u0631\u0622\u0629", photo: /^https:\/\//.test(u.photoURL || "") ? u.photoURL : "" }] });
        });
        return { ok: true };
      });
      async function updateGame(id) {
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`chessGames/${id}`), raw = (await tx.get(ref)).data();
          if (!raw || raw.status === "done") return;
          let g = raw;
          const now = Date.now();
          if (!g.resolvedSeats) {
            const a = (await tx.get(db.doc(`chessGames/${matchId(g.year, g.round - 1, 2 * g.index)}`))).data(), b = (await tx.get(db.doc(`chessGames/${matchId(g.year, g.round - 1, 2 * g.index + 1)}`))).data();
            if (a?.status !== "done" || b?.status !== "done") return;
            const seat = (p) => p.winner === p.whiteUid ? { uid: p.winner, name: p.whiteName, photo: p.whitePhoto } : { uid: p.winner, name: p.blackName, photo: p.blackPhoto };
            const white = seat(a), black = seat(b);
            g = { ...g, resolvedSeats: true, whiteUid: white.uid, blackUid: black.uid, whiteName: white.uid ? white.name : "", blackName: black.uid ? black.name : "", whitePhoto: white.photo || "", blackPhoto: black.photo || "" };
          }
          if (now < g.startsAt) {
            if (g !== raw) tx.set(ref, g);
            return;
          }
          if (!g.whiteUid || !g.blackUid) g = { ...g, status: "done", winner: g.whiteUid || g.blackUid || null, result: "bye", finishedAt: now };
          else if (g.status === "waiting") {
            const white = g.checkedIn.includes(g.whiteUid), black = g.checkedIn.includes(g.blackUid);
            if (white && black) g = { ...g, status: "active", lastAt: g.startsAt };
            else if (now >= g.startsAt + 6e5) g = { ...g, status: "done", winner: white ? g.whiteUid : black ? g.blackUid : null, result: "no-show", finishedAt: now };
          }
          g = adjudicate(g, now);
          if (g !== raw) tx.set(ref, g);
        });
      }
      exports2.checkInChessGame = wrap(async (r) => {
        const { id } = await member(r), gameId = key2(r.data?.gameId);
        await updateGame(gameId);
        const ref = db.doc(`chessGames/${gameId}`);
        await db.runTransaction(async (tx) => {
          const g = (await tx.get(ref)).data(), now = Date.now();
          if (!g || ![g.whiteUid, g.blackUid].includes(id)) fail("\u0647\u0630\u0647 \u0644\u064A\u0633\u062A \u0645\u0628\u0627\u0631\u0627\u062A\u0643");
          if (g.status === "done") fail("\u0627\u0646\u062A\u0647\u062A \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629");
          if (now < g.startsAt - 9e5 || now >= g.startsAt + 6e5) fail("\u0627\u0644\u062D\u0636\u0648\u0631 \u0645\u062A\u0627\u062D \u0642\u0628\u0644 \u0627\u0644\u0645\u0648\u0639\u062F \u0628\u0631\u0628\u0639 \u0633\u0627\u0639\u0629 \u0648\u062D\u062A\u0649 \u0639\u0634\u0631 \u062F\u0642\u0627\u0626\u0642 \u0628\u0639\u062F\u0647");
          tx.update(ref, { checkedIn: [.../* @__PURE__ */ new Set([...g.checkedIn, id])] });
        });
        await updateGame(gameId);
        return { ok: true };
      });
      exports2.moveChessPiece = wrap(async (r) => {
        const { id } = await member(r), gameId = key2(r.data?.gameId), from = String(r.data?.from || ""), to = String(r.data?.to || ""), promotion = r.data?.promotion || "q";
        if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to) || !["q", "r", "b", "n"].includes(promotion)) fail("\u0646\u0642\u0644\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
        await updateGame(gameId);
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`chessGames/${gameId}`), raw = (await tx.get(ref)).data();
          if (!raw || raw.status !== "active") fail("\u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u063A\u064A\u0631 \u0646\u0634\u0637\u0629");
          const now = Date.now(), g = adjudicate(raw, now);
          if (g.status === "done") {
            tx.set(ref, g);
            return;
          }
          if ((g.turn === "w" ? g.whiteUid : g.blackUid) !== id) fail("\u0627\u0646\u062A\u0638\u0631 \u062F\u0648\u0631\u0643");
          const board = replay(g);
          let move;
          try {
            move = board.move({ from, to, promotion });
          } catch {
            fail("\u0627\u0644\u0646\u0642\u0644\u0629 \u063A\u064A\u0631 \u0642\u0627\u0646\u0648\u0646\u064A\u0629");
          }
          if (!move) fail("\u0627\u0644\u0646\u0642\u0644\u0629 \u063A\u064A\u0631 \u0642\u0627\u0646\u0648\u0646\u064A\u0629");
          const side = g.turn === "w" ? "whiteMs" : "blackMs", next = { ...g, [side]: Math.max(0, g[side] - (now - g.lastAt)), fen: board.fen(), moves: [...g.moves, { from, to, ...move.promotion ? { promotion: move.promotion } : {} }], turn: board.turn(), lastAt: now };
          if (board.isCheckmate()) {
            next.status = "done";
            next.winner = id;
            next.result = "checkmate";
            next.finishedAt = now;
          } else if (board.isDraw()) {
            if (g.tiebreak) {
              next.status = "done";
              next.winner = g.blackUid;
              next.result = "armageddon-draw";
              next.finishedAt = now;
            } else Object.assign(next, { fen: new Chess2().fen(), moves: [], turn: "w", whiteMs: 36e4, blackMs: 3e5, tiebreak: true, lastAt: now });
          }
          tx.set(ref, next);
        });
        return { ok: true };
      });
      exports2.resignChessGame = wrap(async (r) => {
        const { id } = await member(r), gameId = key2(r.data?.gameId);
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`chessGames/${gameId}`), g = (await tx.get(ref)).data();
          if (!g || g.status !== "active" || ![g.whiteUid, g.blackUid].includes(id)) fail("\u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629");
          tx.update(ref, { status: "done", winner: g.whiteUid === id ? g.blackUid : g.whiteUid, result: "resigned", finishedAt: Date.now() });
        });
        return { ok: true };
      });
      exports2.prepareChessTournament = wrap(async (r) => {
        await admin(r, "staff");
        const year = Number(r.data?.year);
        if (!Number.isInteger(year) || year < 2026 || year > 2100) fail("\u0633\u0646\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
        await ensure(year);
        await prepare(year);
        return { ok: true };
      });
      async function tickAll() {
        const y = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Tripoli", year: "numeric" }).format(/* @__PURE__ */ new Date()));
        await ensure((/* @__PURE__ */ new Date()).getUTCMonth() > 6 ? y + 1 : y);
        const all = await db.collection("chessTournaments").get();
        for (const d of all.docs) {
          const c = d.data();
          if (c.status === "finished") continue;
          await prepare(c.year);
          if (Date.now() < matchTime(c.year, 0, 0) - 9e5) continue;
          const games = (await db.collection("chessGames").where("year", "==", c.year).where("status", "in", ["waiting", "active"]).where("startsAt", "<=", Date.now() + 9e5).get()).docs.sort((a, b) => a.data().round - b.data().round);
          for (const game of games) await updateGame(game.id);
          const final = (await db.doc(`chessGames/${matchId(c.year, 6, 0)}`).get()).data();
          if (final?.status === "done") {
            await db.runTransaction(async (tx) => {
              const ref = db.doc(`chessTournaments/${c.year}`), old = (await tx.get(ref)).data();
              if (old.status === "finished") return;
              tx.update(ref, { status: "finished", winner: final.winner, winnerName: final.winner === final.whiteUid ? final.whiteName : final.blackName, finishedAt: timestamp() });
            });
          }
        }
      }
      return { tickAll, prepare, updateGame };
    }
    module.exports = { installChess, matchTime, tournamentWindow, adjudicate, matchId };
  }
});

// functions/competition-calendar.mjs
var competition_calendar_exports = {};
__export(competition_calendar_exports, {
  calendar: () => calendar,
  categoryNames: () => categoryNames,
  literary: () => literary,
  phaseFor: () => phaseFor
});
function calendar(year, category) {
  const isLiterary = literary.includes(category);
  return isLiterary ? { registration: [at(year, 7, 1), at(year, 10, 16)], rounds: [[at(year, 11, 20), at(year, 12, 6)], [at(year, 12, 13), at(year, 12, 29)], [at(year + 1, 1, 6), at(year + 1, 1, 22)]], newWorkDeadlines: [0, at(year, 12, 13), at(year + 1, 1, 6)], announceAt: at(year + 1, 1, 27) } : { registration: [at(year, 2, 1), at(year, 3, 2)], rounds: [[at(year, 3, 15), at(year, 3, 31)], [at(year, 4, 7), at(year, 4, 23)], [at(year, 5, 1), at(year, 5, 16)]], newWorkDeadlines: [0, at(year, 4, 7), at(year, 4, 30)], announceAt: at(year, 5, 20) };
}
function phaseFor(c, now = Date.now()) {
  const t = calendar(c.year, c.category);
  if (now < t.registration[0]) return { id: "upcoming", title: "\u0642\u0631\u064A\u0628\u064B\u0627", round: 0 };
  if (now < t.registration[1]) return { id: "registration", title: "\u0627\u0644\u062A\u0642\u062F\u064A\u0645 \u0645\u0641\u062A\u0648\u062D", round: 0 };
  for (let i = 0; i < 3; i++) {
    if (now < t.rounds[i][0]) return { id: i ? "preparation" : "review", title: i ? "\u062A\u062C\u0647\u064A\u0632 \u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629" : "\u0645\u0631\u0627\u062C\u0639\u0629 \u0648\u0627\u062E\u062A\u064A\u0627\u0631 \u0661\u0660\u0660", round: i + 1, deadline: t.newWorkDeadlines[i] };
    if (now < t.rounds[i][1]) return { id: "voting", title: ["\u0661\u0660\u0660 \u0625\u0644\u0649 \u0663\u0660", "\u0663\u0660 \u0625\u0644\u0649 \u0661\u0660", "\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0639\u0634\u0631\u0629"][i], round: i + 1 };
  }
  return now < t.announceAt ? { id: "pendingResults", title: "\u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0625\u0639\u0644\u0627\u0646 \u0627\u0644\u0646\u062A\u064A\u062C\u0629", round: 3 } : { id: "finished", title: "\u0627\u0646\u062A\u0647\u062A", round: 3 };
}
var literary, categoryNames, at;
var init_competition_calendar = __esm({
  "functions/competition-calendar.mjs"() {
    literary = ["short", "novel", "children"];
    categoryNames = { short: "\u0627\u0644\u0642\u0635\u0635 \u0627\u0644\u0642\u0635\u064A\u0631\u0629", novel: "\u0627\u0644\u0631\u0648\u0627\u064A\u0627\u062A", children: "\u0642\u0635\u0635 \u0627\u0644\u0623\u0637\u0641\u0627\u0644", story: "\u0627\u0644\u0642\u0635\u0635 \u0627\u0644\u0635\u0648\u062A\u064A\u0629", poetry: "\u0627\u0644\u0634\u0639\u0631", singing: "\u0627\u0644\u063A\u0646\u0627\u0621" };
    at = (y, m, d) => Date.UTC(y, m - 1, d) - 72e5;
  }
});

// functions/competitions.cjs
var require_competitions = __commonJS({
  "functions/competitions.cjs"(exports, module) {
    "use strict";
    var { createHash, randomUUID } = __require("node:crypto");
    var CATEGORIES = ["short", "novel", "children", "story", "poetry", "singing"];
    function ranked(entries) {
      return [...entries].sort((a, b) => (b.votes || 0) - (a.votes || 0) || (a.enteredAt || 0) - (b.enteredAt || 0) || a.id.localeCompare(b.id));
    }
    function eligible(c, now) {
      return c && c.published === true && now >= c.opensAt && now < c.closesAt;
    }
    function installCompetitions({ exports: exports2, wrap, db, admin, member, key: key2, text, timestamp, HttpsError }) {
      const fail = (m) => {
        throw new HttpsError("failed-precondition", m);
      }, values = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
      async function tick(id) {
        const { calendar: calendar2, phaseFor: phaseFor2, literary: literary2 } = await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports));
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`competitions/${id}`), c2 = (await tx.get(ref)).data();
          if (!c2?.published || c2.announced) return;
          const t = calendar2(c2.year, c2.category), now = Date.now(), phase = phaseFor2(c2, now), current = c2.roundIndex || 0;
          let target = current;
          if (now >= t.rounds[0][0] && current === 0) target = 1;
          else if (current >= 1 && current <= 3 && now >= t.rounds[current - 1][1]) target = current + 1;
          if (target === current && !(current === 4 && now >= t.announceAt)) return;
          const allEntries = values(await tx.get(db.collection("competitionEntries").where("competitionId", "==", id))), candidateEntries = allEntries.filter((e) => e.approved || e.eligible), workDocs = await Promise.all(candidateEntries.map((e) => tx.get(db.doc(`${e.kind}/${e.workId}`)))), publishedIds = new Set(candidateEntries.filter((e, i) => workDocs[i].data()?.moderationStatus === "published").map((e) => e.id)), entries = allEntries.filter((e) => publishedIds.has(e.id)), approved = entries.filter((e) => e.approved === true);
          if (target === 1) {
            for (const e of approved) tx.update(db.doc(`competitionEntries/${e.id}`), { eligible: true, eligibleRound: 1, votes: 0 });
            tx.update(ref, { roundIndex: 1 });
            return;
          }
          if (target === 2 || target === 3) {
            const winners = ranked(entries.filter((e) => e.eligibleRound === current && !e.needsNewWork && e.eligible)).slice(0, target === 2 ? 30 : 10), selected = new Set(winners.map((e) => e.id));
            for (const e of entries.filter((e2) => e2.eligibleRound === current)) {
              const keep = selected.has(e.id);
              tx.update(db.doc(`competitionEntries/${e.id}`), { eligible: keep, eligibleRound: keep ? target : 0, votes: 0, needsNewWork: keep && !literary2.includes(c2.category), newWorkDueAt: t.newWorkDeadlines[target - 1] });
            }
            tx.update(ref, { roundIndex: target });
            return;
          }
          const resultRef = db.doc(`competitionResults/${id}`), old = (await tx.get(resultRef)).data();
          if (target === 4 && current === 3) {
            const winners = ranked(entries.filter((e) => e.eligibleRound === 3 && e.eligible && !e.needsNewWork)).slice(0, 10).map((e, i) => ({ rank: i + 1, author: e.author, title: e.title, workId: e.workId, kind: e.kind, votes: e.votes || 0 }));
            tx.set(resultRef, { winners });
            tx.update(ref, { roundIndex: 4 });
            return;
          }
          if (current === 4 && now >= t.announceAt) {
            tx.set(db.doc(`competitionHonours/${id}`), { competitionId: id, title: c2.title, year: c2.year, category: c2.category, winners: old?.winners || [], published: true, createdAt: timestamp() });
            tx.update(ref, { announced: true });
          }
        });
        const c = (await db.doc(`competitions/${id}`).get()).data();
        if (c && !c.announced) {
          const t = (await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports))).calendar(c.year, c.category), now = Date.now(), r = c.roundIndex || 0;
          if (r === 0 && now >= t.rounds[0][0] || r >= 1 && r <= 3 && now >= t.rounds[r - 1][1] || r === 4 && now >= t.announceAt) await tick(id);
        }
      }
      exports2.createCompetition = wrap(async (r) => {
        const actor = await admin(r, "staff"), category = r.data?.category, year = Number(r.data?.year);
        if (!CATEGORIES.includes(category) || !Number.isInteger(year) || year < 2026 || year > 2100) fail("\u0631\u0627\u062C\u0639 \u0627\u0644\u0641\u0626\u0629 \u0648\u0627\u0644\u0633\u0646\u0629");
        const { calendar: calendar2, categoryNames: categoryNames2 } = await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports)), t = calendar2(year, category), id = `${year}-${category}`, title = r.data?.title ? text(r.data.title, 160) : `\u0645\u0633\u0627\u0628\u0642\u0629 ${categoryNames2[category]}`;
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`competitions/${id}`);
          if ((await tx.get(ref)).exists) fail("\u0627\u0644\u062F\u0648\u0631\u0629 \u0645\u0648\u062C\u0648\u062F\u0629 \u0628\u0627\u0644\u0641\u0639\u0644");
          tx.create(ref, { title, category, year, roundIndex: 0, opensAt: t.registration[0], closesAt: t.registration[1], published: true, announced: false, createdBy: actor, createdAt: timestamp() });
        });
        return { id };
      });
      exports2.reviewCompetitionEntry = wrap(async (r) => {
        const actor = await admin(r, "staff"), entryId = key2(r.data?.entryId), approved = r.data?.approved === true;
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`competitionEntries/${entryId}`), e = (await tx.get(ref)).data();
          if (!e) fail("\u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629");
          const c = (await tx.get(db.doc(`competitions/${e.competitionId}`))).data(), { calendar: calendar2 } = await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports));
          if (Date.now() >= calendar2(c.year, c.category).rounds[0][0]) fail("\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0645\u0627\u0626\u0629 \u0623\u063A\u0644\u0642 \u0639\u0646\u062F \u0628\u062F\u0621 \u0627\u0644\u062A\u0635\u0648\u064A\u062A");
          const all = values(await tx.get(db.collection("competitionEntries").where("competitionId", "==", e.competitionId)));
          if (approved && !e.approved && all.filter((e2) => e2.approved).length >= 100) fail("\u0627\u0643\u062A\u0645\u0644 \u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0627\u0626\u0629 \u0639\u0645\u0644 \u0644\u0647\u0630\u0647 \u0627\u0644\u0641\u0626\u0629");
          tx.update(ref, { approved, reviewedBy: actor, reviewedAt: timestamp() });
        });
        return { ok: true };
      });
      exports2.enterCompetition = wrap(async (r) => {
        const { id } = await member(r), competitionId = key2(r.data?.competitionId), workId = key2(r.data?.workId);
        if (r.data?.accepted !== true) fail("\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0627\u062A\u0641\u0627\u0642 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629");
        await tick(competitionId);
        const { calendar: calendar2, phaseFor: phaseFor2, literary: literary2 } = await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports));
        await db.runTransaction(async (tx) => {
          const c = (await tx.get(db.doc(`competitions/${competitionId}`))).data();
          if (!c?.published) fail("\u0627\u0644\u0645\u0633\u0627\u0628\u0642\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629");
          const phase = phaseFor2(c), audio = !literary2.includes(c.category), entry = db.doc(`competitionEntries/${competitionId}_${id}`), old = (await tx.get(entry)).data();
          const submittingNew = audio && old?.eligible && old.needsNewWork && Date.now() < old.newWorkDueAt && old.eligibleRound >= 2;
          if (phase.id !== "registration" && !submittingNew) fail("\u0627\u0644\u062A\u0642\u062F\u064A\u0645 \u063A\u064A\u0631 \u0645\u0641\u062A\u0648\u062D \u0627\u0644\u0622\u0646");
          if (phase.id === "registration" && old) fail("\u0644\u0643 \u0645\u0634\u0627\u0631\u0643\u0629 \u0641\u064A \u0647\u0630\u0647 \u0627\u0644\u0641\u0626\u0629 \u0628\u0627\u0644\u0641\u0639\u0644");
          const kind = audio ? "audios" : "stories", work = (await tx.get(db.doc(`${kind}/${workId}`))).data();
          if (!work || work.authorId !== id || work.moderationStatus !== "published" || work.ageRating !== "general") fail("\u0627\u062E\u062A\u0631 \u0639\u0645\u0644\u064B\u0627 \u0645\u0639\u062A\u0645\u062F\u064B\u0627 \u062A\u0645\u0644\u0643\u0647");
          if ((audio ? work.category || "story" : work.type) !== c.category) fail("\u0646\u0648\u0639 \u0627\u0644\u0639\u0645\u0644 \u0644\u0627 \u064A\u0637\u0627\u0628\u0642 \u0627\u0644\u0641\u0626\u0629");
          let fingerprintText = String(work.body || work.url || workId).trim();
          if (work.type === "novel") {
            const chapters = values(await tx.get(db.collection("chapters").where("storyId", "==", workId))).filter((x) => x.moderationStatus === "published").sort((a, b) => a.number - b.number);
            if (!chapters.length) fail("\u0627\u0644\u0631\u0648\u0627\u064A\u0629 \u062A\u062D\u062A\u0627\u062C \u0641\u0635\u0644\u064B\u0627 \u0645\u0639\u062A\u0645\u062F\u064B\u0627 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644");
            fingerprintText = chapters.map((x) => String(x.body || "").trim()).join("\n");
          }
          const claim = db.doc(`competitionWorkClaims/${kind}_${workId}`), hash = createHash("sha256").update(fingerprintText).digest("hex"), fingerprint = db.doc(`competitionFingerprints/${hash}`);
          if ((await tx.get(claim)).exists || (await tx.get(fingerprint)).exists) fail("\u0633\u0628\u0642 \u062A\u0642\u062F\u064A\u0645 \u0627\u0644\u0639\u0645\u0644 \u0623\u0648 \u0646\u0635\u0647\u061B \u064A\u0644\u0632\u0645 \u0639\u0645\u0644 \u062C\u062F\u064A\u062F");
          tx.create(claim, { competitionId, authorId: id, createdAt: timestamp() });
          tx.create(fingerprint, { competitionId, authorId: id, workId });
          tx.set(entry, { ...old || {}, competitionId, authorId: id, author: work.author || "\u0639\u0636\u0648 \u0645\u0631\u0622\u0629", title: work.title, workId, kind, category: c.category, votes: 0, eligible: old?.eligible || false, eligibleRound: old?.eligibleRound || 0, approved: old?.approved || false, needsNewWork: false, enteredAt: old?.enteredAt || Date.now(), agreementVersion: "2026-12-25-v1", acceptedAt: timestamp(), active: true });
        });
        return { ok: true };
      });
      exports2.voteCompetition = wrap(async (r) => {
        const { id } = await member(r), competitionId = key2(r.data?.competitionId), entryId = key2(r.data?.entryId);
        await tick(competitionId);
        const { phaseFor: phaseFor2 } = await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports));
        await db.runTransaction(async (tx) => {
          const c = (await tx.get(db.doc(`competitions/${competitionId}`))).data();
          if (!c?.published) fail("\u0627\u0644\u0645\u0633\u0627\u0628\u0642\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629");
          const phase = phaseFor2(c);
          if (phase.id !== "voting") fail("\u0627\u0644\u062A\u0635\u0648\u064A\u062A \u0645\u063A\u0644\u0642 \u0627\u0644\u0622\u0646");
          const ref = db.doc(`competitionEntries/${entryId}`), e = (await tx.get(ref)).data();
          if (!e || e.competitionId !== competitionId || !e.eligible || e.needsNewWork || e.eligibleRound !== phase.round) fail("\u0627\u0644\u0639\u0645\u0644 \u063A\u064A\u0631 \u0645\u0624\u0647\u0644 \u0644\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629");
          const vote = db.doc(`competitionVotes/${competitionId}_${phase.round}_${id}`), work = (await tx.get(db.doc(`${e.kind}/${e.workId}`))).data();
          if ((await tx.get(vote)).exists) fail("\u0644\u0643 \u0635\u0648\u062A \u0648\u0627\u062D\u062F \u0641\u064A \u0643\u0644 \u0641\u0626\u0629 \u0628\u0647\u0630\u0647 \u0627\u0644\u0645\u0631\u062D\u0644\u0629");
          if (work?.moderationStatus !== "published") fail("\u0627\u0644\u0639\u0645\u0644 \u0644\u0645 \u064A\u0639\u062F \u0645\u062A\u0627\u062D\u064B\u0627");
          tx.create(vote, { memberId: id, competitionId, entryId, roundIndex: phase.round, createdAt: timestamp() });
          tx.update(ref, { votes: (e.votes || 0) + 1 });
        });
        return { ok: true };
      });
      exports2.advanceCompetition = wrap(async (r) => {
        await admin(r, "staff");
        await tick(key2(r.data?.competitionId));
        return { ok: true };
      });
      async function tickAll() {
        const now = /* @__PURE__ */ new Date(), year = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Tripoli", year: "numeric" }).format(now)), month = Number(new Intl.DateTimeFormat("en", { timeZone: "Africa/Tripoli", month: "numeric" }).format(now)), targetYear = month >= 10 ? year + 1 : year;
        const { calendar: calendar2, categoryNames: categoryNames2 } = await Promise.resolve().then(() => (init_competition_calendar(), competition_calendar_exports));
        for (const category of CATEGORIES) {
          const id = `${targetYear}-${category}`, ref = db.doc(`competitions/${id}`), t = calendar2(targetYear, category);
          await db.runTransaction(async (tx) => {
            if ((await tx.get(ref)).exists) return;
            tx.create(ref, { title: `\u0645\u0633\u0627\u0628\u0642\u0629 ${categoryNames2[category]}`, category, year: targetYear, roundIndex: 0, opensAt: t.registration[0], closesAt: t.registration[1], published: true, announced: false, createdBy: "annual-calendar", createdAt: timestamp() });
          });
        }
        const all = await db.collection("competitions").get();
        for (const d of all.docs) if (d.data().published && !d.data().announced) await tick(d.id);
      }
      return { tick, tickAll };
    }
    module.exports = { installCompetitions, eligible, ranked, CATEGORIES };
  }
});

// worker/community-source.mjs
var import_games = __toESM(require_games(), 1);
var import_chess_tournament = __toESM(require_chess_tournament(), 1);
var import_competitions = __toESM(require_competitions(), 1);

// worker/community-storage.mjs
var snapshot = (path, value) => ({ id: path.split("/").at(-1), exists: value !== void 0, data: () => structuredClone(value) });
function decode(v) {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decode);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]));
  return null;
}
async function readFirestore(env, token, ref) {
  const parts = ref.path.split("/");
  if (!["stories", "audios", "chapters"].includes(parts[0])) return ref.query ? [] : void 0;
  const base = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`, headers = token ? { Authorization: `Bearer ${token}` } : {}, url = ref.query ? base + ":runQuery" : base + "/" + ref.path.split("/").map(encodeURIComponent).join("/");
  let options = { headers };
  if (ref.query) {
    const filters = [...ref.filters, ["moderationStatus", "==", "published"], ["ageRating", "==", "general"]].map(([field, op, value]) => {
      if (op !== "==" || typeof value !== "string") throw Error("unsupported external query");
      return { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { stringValue: value } } };
    });
    options = { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: parts[0] }], ...filters.length ? { where: filters.length === 1 ? filters[0] : { compositeFilter: { op: "AND", filters } } } : {}, limit: 201 } }) };
  }
  const r = await fetch(url, options);
  if (r.status === 404 || r.status === 403) return ref.query ? [] : void 0;
  if (!r.ok) throw Error("\u062A\u0639\u0630\u0651\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0639\u0645\u0644 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629");
  const raw = await r.json(), unpack = (d) => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, decode(v)]));
  if (ref.query) return raw.filter((x) => x.document).map((x) => ({ id: x.document.name.split("/").at(-1), ...unpack(x.document) }));
  return unpack(raw);
}
function storageDatabase(storage, external) {
  const remote = (ref) => ["stories", "audios", "chapters"].includes(ref.path.split("/")[0]);
  function doc(path) {
    return { path, get: async () => snapshot(path, remote({ path }) ? await external({ path }) : await storage.get("doc:" + path)) };
  }
  function query(path, filters = [], orders = [], cap = Infinity) {
    return { path, query: true, filters, orders, cap, where: (...f) => query(path, [...filters, f], orders, cap), orderBy: (...o) => query(path, filters, [...orders, o], cap), limit: (n) => query(path, filters, orders, n), get: () => read({ path, query: true, filters, orders, cap }) };
  }
  async function read(ref) {
    if (!ref.query) return ref.get();
    let values = remote(ref) ? await external(ref) : [...await storage.list({ prefix: "doc:" + ref.path + "/" })].filter(([p]) => p.slice(("doc:" + ref.path + "/").length).indexOf("/") < 0).map(([p, v]) => ({ id: p.split("/").at(-1), ...v }));
    for (const [field, op, v] of ref.filters) values = values.filter((x) => op === "==" ? x[field] === v : op === "in" ? v.includes(x[field]) : op === "<=" ? x[field] <= v : false);
    values.sort((a, b) => {
      for (const [f, d] of ref.orders) {
        if (a[f] !== b[f]) return (a[f] < b[f] ? -1 : 1) * (d === "desc" ? -1 : 1);
      }
      return a.id.localeCompare(b.id);
    });
    return { docs: values.slice(0, ref.cap).map((v) => snapshot(ref.path + "/" + v.id, v)) };
  }
  return { doc, collection: (path) => query(path), runTransaction: async (fn) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const version = await storage.get("revision") || 0, writes = /* @__PURE__ */ new Map(), pending = [];
      const get = async (ref) => {
        if (writes.has(ref.path) && !ref.query) return snapshot(ref.path, writes.get(ref.path));
        return read(ref);
      };
      const result = await fn({ get, set: (ref, value) => {
        if (remote(ref)) throw Error("external writes forbidden");
        writes.set(ref.path, structuredClone(value));
      }, create: (ref, value) => {
        if (remote(ref)) throw Error("external writes forbidden");
        writes.set(ref.path, structuredClone(value));
      }, update: (ref, patch) => {
        const job = (async () => {
          const old = (await get(ref)).data();
          if (!old) throw Error("\u0627\u0644\u0633\u062C\u0644 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F");
          writes.set(ref.path, { ...old, ...structuredClone(patch) });
        })();
        pending.push(job);
        return job;
      } });
      await Promise.all(pending);
      const committed = await storage.transaction(async (tx) => {
        if ((await tx.get("revision") || 0) !== version) return false;
        for (const [p, v] of writes) await tx.put("doc:" + p, v);
        if (writes.size) await tx.put("revision", version + 1);
        return true;
      });
      if (committed) return result;
    }
    throw Error("\u0647\u0646\u0627\u0643 \u0637\u0644\u0628 \u0645\u062A\u0632\u0627\u0645\u0646\u061B \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649");
  } };
}
function createWorkReader(env, token) {
  if (!env.COMMUNITY) return (ref) => readFirestore(env, token, ref);
  const cache = /* @__PURE__ */ new Map();
  let queued = [], scheduled = false;
  async function flush() {
    scheduled = false;
    const items = queued;
    queued = [];
    for (let n = 0; n < items.length; n += 30) {
      const batch = items.slice(n, n + 30);
      try {
        const stub = env.COMMUNITY.get(env.COMMUNITY.idFromName("work-verification"));
        const r = await stub.fetch("https://internal/verify", { method: "POST", body: JSON.stringify({ scope: "verifyWorks", token, paths: batch.map((x) => x.path) }) }), data = await r.json();
        if (!r.ok) throw Error(data.error || "\u062A\u0639\u0630\u0651\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0623\u0639\u0645\u0627\u0644");
        batch.forEach((x) => x.resolve(data.works[x.path]));
      } catch (e) {
        batch.forEach((x) => x.reject(e));
      }
    }
  }
  return (ref) => {
    if (ref.query) return readFirestore(env, token, ref);
    if (!cache.has(ref.path)) {
      cache.set(ref.path, new Promise((resolve, reject) => {
        queued.push({ path: ref.path, resolve, reject });
        if (!scheduled) {
          scheduled = true;
          queueMicrotask(flush);
        }
      }));
    }
    return cache.get(ref.path);
  };
}
async function verifyWorkBatch(env, token, paths) {
  if (!Array.isArray(paths) || paths.length > 30 || paths.some((p) => !/^(stories|audios|chapters)\/[-_a-zA-Z0-9]{1,180}$/.test(p))) throw Error("\u0645\u0639\u0631\u0651\u0641\u0627\u062A \u0623\u0639\u0645\u0627\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
  const base = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
  const r = await fetch(base + ":batchGet", { method: "POST", headers: { "Content-Type": "application/json", ...token ? { Authorization: `Bearer ${token}` } : {} }, body: JSON.stringify({ documents: paths.map((p) => base.slice("https://firestore.googleapis.com/v1/".length) + "/" + p) }) });
  if (r.status === 403) {
    const values = await Promise.all(paths.map((path) => readFirestore(env, token, { path })));
    return Object.fromEntries(paths.map((path, i) => [path, values[i] ?? null]));
  }
  if (!r.ok) throw Error("\u062A\u0639\u0630\u0651\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u0629");
  const rows = await r.json(), works = {};
  for (const row of rows) {
    if (row.found) {
      const path = row.found.name.split("/documents/")[1];
      works[path] = Object.fromEntries(Object.entries(row.found.fields || {}).map(([k, v]) => [k, decode(v)]));
    }
  }
  return works;
}

// worker/community-source.mjs
var json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
var key = (v) => {
  if (typeof v !== "string" || !/^[-_a-zA-Z0-9]{1,180}$/.test(v)) throw Error("\u0645\u0639\u0631\u0651\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D");
  return v;
};
var CommunityEngine = class {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async fetch(request) {
    try {
      const input = await request.json(), { scope, action, payload = {}, actor = null, token = "" } = input;
      if (scope === "verifyWorks") return json({ works: await verifyWorkBatch(this.env, token, input.paths) });
      if (scope === "reports") {
        if (!actor?.uid) return json({ error: "auth" }, 403);
        if (action === "reserveEvidence") {
          const day = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), k = "reportQuota:" + day + ":" + actor.uid;
          return this.ctx.storage.transaction(async (tx) => {
            const n = await tx.get(k) || 0;
            if (n >= 5) return json({ error: "\u0628\u0644\u063A\u062A \u062D\u062F \u0628\u0644\u0627\u063A\u0627\u062A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0627\u062A \u0627\u0644\u064A\u0648\u0645\u064A\u061B \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u062F\u0639\u0645 \u0639\u0646\u062F \u0627\u0644\u0636\u0631\u0648\u0631\u0629" }, 429);
            await tx.put(k, n + 1);
            return json({ result: { reserved: true } });
          });
        }
        if (action === "recordEvidence") {
          const reportId = crypto.randomUUID(), messages = Array.isArray(payload.messages) ? payload.messages : [];
          const chunks = [];
          let batch = [], bytes = 2;
          const encoder = new TextEncoder();
          for (const message of messages) {
            const n = encoder.encode(JSON.stringify(message)).length + 1;
            if (n > 48e3) throw Error("Message evidence too large");
            if (bytes + n > 48e3 && batch.length) {
              chunks.push(batch);
              batch = [];
              bytes = 2;
            }
            batch.push(message);
            bytes += n;
          }
          if (batch.length) chunks.push(batch);
          const { messages: ignored, ...metadata } = payload;
          await this.ctx.storage.transaction(async (tx) => {
            for (let i = 0; i < chunks.length; i++) await tx.put("evidenceChunk:" + reportId + ":" + i, chunks[i]);
            await tx.put("evidence:" + reportId, { ...metadata, reporterId: actor.uid, capturedAt: Date.now(), chunkCount: chunks.length, messageCount: messages.length });
          });
          return json({ result: { reportId } });
        }
        if (action === "listEvidence" && actor.owner) {
          const cursor = typeof payload.cursor === "string" && /^[a-zA-Z0-9_-]{1,180}$/.test(payload.cursor) ? payload.cursor : "";
          const records = await this.ctx.storage.list({ prefix: "evidence:", limit: 5, ...cursor ? { startAfter: "evidence:" + cursor } : {} });
          const entries = Array.from(records, ([id, v]) => ({
            reportId: id.slice("evidence:".length),
            reporterId: v.reporterId,
            conversationId: v.conversationId,
            reason: v.reason,
            capturedAt: v.capturedAt,
            messageCount: v.messageCount ?? v.messages?.length ?? 0
          }));
          return json({ result: { entries, nextCursor: entries.length === 5 ? entries[entries.length - 1].reportId : null } });
        }
        if (action === "readEvidence" && actor.owner) {
          const reportId = key(payload.reportId);
          const evidence = await this.ctx.storage.get("evidence:" + reportId);
          if (!evidence) return json({ result: null });
          if (Number.isInteger(evidence.chunkCount)) {
            const messages = [];
            for (let i = 0; i < evidence.chunkCount; i++) {
              const chunk = await this.ctx.storage.get("evidenceChunk:" + reportId + ":" + i);
              if (!Array.isArray(chunk)) throw Error("Incomplete conversation evidence");
              messages.push(...chunk);
            }
            return json({ result: { ...evidence, messages } });
          }
          return json({ result: evidence });
        }
        return json({ error: "forbidden" }, 403);
      }
      if (!["daily", "chess", "competition"].includes(scope)) return json({ error: "scope" }, 400);
      const db = storageDatabase(this.ctx.storage, createWorkReader(this.env, token)), exports = {};
      class DomainError extends Error {
        constructor(code, message) {
          super(message);
          this.code = code;
        }
      }
      const dependencies = {
        exports,
        wrap: (f) => f,
        db,
        key,
        text: (v, n) => {
          if (typeof v !== "string" || !v.trim() || v.length > n) throw Error("\u0631\u0627\u062C\u0639 \u0627\u0644\u0646\u0635");
          return v.trim();
        },
        timestamp: () => Date.now(),
        HttpsError: DomainError,
        member: async () => {
          if (!actor?.uid) throw Error("\u0633\u062C\u0651\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u064B\u0627");
          return { id: actor.uid };
        },
        admin: async () => {
          if (!actor?.owner) throw Error("\u0644\u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0627\u0644\u0643\u0629 \u0641\u0642\u0637");
          return actor.uid;
        },
        getAuth: () => ({ getUser: async (id) => {
          if (id !== actor?.uid) throw Error("\u0627\u0644\u062D\u0633\u0627\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D");
          return { displayName: actor.displayName, photoURL: actor.photoURL };
        } })
      };
      const games = import_games.default.installGames(dependencies), chess = import_chess_tournament.default.installChess(dependencies), competitions = import_competitions.default.installCompetitions(dependencies);
      const allowed = { daily: ["startDailyGame", "flipDailyCard"], chess: ["enterChessTournament", "checkInChessGame", "moveChessPiece", "resignChessGame"], competition: ["enterCompetition", "voteCompetition", "reviewCompetitionEntry"] };
      if (action === "state" || action === "tick") {
        if (scope === "chess") await chess.tickAll();
        if (scope === "competition") await competitions.tickAll();
        const rows = async (name) => (await db.collection(name).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
        if (scope === "daily") {
          const day = import_games.default.tripoliDay(), leaders = (await rows("dailyPlayers")).filter((p) => p.day === day).sort((a, b) => b.points - a.points || a.reachedAt - b.reachedAt || a.memberId.localeCompare(b.memberId)).slice(0, 3);
          return json({ day, leaders });
        }
        if (scope === "chess") return json({ tournaments: await rows("chessTournaments"), games: await rows("chessGames") });
        const seasons = await rows("competitions"), entries = await rows("competitionEntries"), honours = await rows("competitionHonours");
        return json({ seasons, entries: entries.filter((e) => e.approved || e.authorId === actor?.uid || actor?.owner), honours, owner: actor?.owner === true });
      }
      if (!allowed[scope].includes(action) || !actor?.uid) return json({ error: "\u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D" }, 403);
      if (scope === "chess") await chess.tickAll();
      return json({ result: await exports[action]({ auth: { uid: actor.uid }, data: payload }) });
    } catch (e) {
      return json({ error: e.message || "\u062A\u0639\u0630\u0651\u0631 \u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0629" }, 400);
    }
  }
};
export {
  CommunityEngine
};
/**
 * @license
 * Copyright (c) 2025, Jeff Hlywa (jhlywa@gmail.com)
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice,
 *    this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 */
