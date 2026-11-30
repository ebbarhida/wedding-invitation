/**
 * Generator QR Code Murni JavaScript (Tanpa Dependensi Eksternal)
 * ------------------------------------------------------------------
 * Implementasi ISO/IEC 18004 (Model 2, Mode Byte UTF-8, Level ECC M)
 * untuk Version 1 s.d. 10 (kapasitas hingga ~213 byte UTF-8).
 * Digunakan untuk QR Buku Tamu dan Link Generator offline maupun online.
 */

// Tabel Parameter Level M: [totalDataCodewords, ecCodewordsPerBlock, group1Blocks, group1DataCW, group2Blocks, group2DataCW]
const VERSION_TABLE_M = {
  1: [16, 10, 1, 16, 0, 0],
  2: [28, 16, 1, 28, 0, 0],
  3: [44, 26, 1, 44, 0, 0],
  4: [64, 18, 2, 32, 0, 0],
  5: [86, 24, 2, 43, 0, 0],
  6: [108, 16, 4, 27, 0, 0],
  7: [124, 18, 4, 31, 0, 0],
  8: [154, 22, 2, 38, 2, 39],
  9: [182, 22, 3, 36, 2, 37],
  10: [216, 26, 4, 43, 1, 44],
};

const ALIGNMENT_POSITIONS = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

// GF(256) Lookup Tables (polinomial primitif 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(data, ecCount) {
  const gen = getGeneratorPoly(ecCount);
  const res = new Array(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ res[0];
    res.shift();
    res.push(0);
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function selectVersion(byteLength) {
  for (let v = 1; v <= 10; v++) {
    const capacityBytes = VERSION_TABLE_M[v][0];
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    const maxDataBytes = Math.floor((capacityBytes * 8 - headerBits) / 8);
    if (byteLength <= maxDataBytes) return v;
  }
  return 10;
}

function encodeBytesToCodewords(bytes, version) {
  const [totalDataCW] = VERSION_TABLE_M[version];
  const charCountBits = version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((totalDataCW * 8 - 4 - charCountBits) / 8);
  const payload = bytes.slice(0, maxBytes);

  const bits = [];
  const pushBits = (val, count) => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode Byte = 0100
  pushBits(0b0100, 4);
  pushBits(payload.length, charCountBits);
  for (const b of payload) pushBits(b, 8);

  // Terminator (maks 4 bit nol)
  const totalBitsCapacity = totalDataCW * 8;
  const termBits = Math.min(4, totalBitsCapacity - bits.length);
  for (let i = 0; i < termBits; i++) bits.push(0);

  // Pad ke kelipatan 8
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0;
    for (let b = 0; b < 8; b++) cw = (cw << 1) | bits[i + b];
    codewords.push(cw);
  }

  // Pad bytes bergantian 0xEC & 0x11
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < totalDataCW) {
    codewords.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  return codewords;
}

function interleaveBlocks(dataCW, version) {
  const [, ecPerBlock, g1Count, g1Len, g2Count, g2Len] =
    VERSION_TABLE_M[version];
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;

  for (let i = 0; i < g1Count; i++) {
    const block = dataCW.slice(offset, offset + g1Len);
    offset += g1Len;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomon(block, ecPerBlock));
  }
  for (let i = 0; i < g2Count; i++) {
    const block = dataCW.slice(offset, offset + g2Len);
    offset += g2Len;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomon(block, ecPerBlock));
  }

  const finalCW = [];
  const maxDataLen = Math.max(g1Len, g2Len);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalCW.push(blk[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const blk of ecBlocks) {
      if (i < blk.length) finalCW.push(blk[i]);
    }
  }

  return finalCW;
}

function createEmptyMatrix(size) {
  return {
    size,
    modules: Array.from({ length: size }, () => new Int8Array(size)), // 0 = white, 1 = black
    reserved: Array.from({ length: size }, () => new Uint8Array(size)), // 1 = function module
  };
}

function setFunctionModule(mat, r, c, val) {
  if (r < 0 || c < 0 || r >= mat.size || c >= mat.size) return;
  mat.modules[r][c] = val ? 1 : 0;
  mat.reserved[r][c] = 1;
}

function drawFinderPattern(mat, top, left) {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = top + dr;
      const c = left + dc;
      if (r < 0 || c < 0 || r >= mat.size || c >= mat.size) continue;
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      setFunctionModule(mat, r, c, inOuter && (isBorder || isCenter));
    }
  }
}

function drawAlignmentPattern(mat, centerR, centerC) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunctionModule(mat, centerR + dr, centerC + dc, dist !== 1);
    }
  }
}

function drawFunctionPatterns(mat, version) {
  const s = mat.size;
  drawFinderPattern(mat, 0, 0);
  drawFinderPattern(mat, 0, s - 7);
  drawFinderPattern(mat, s - 7, 0);

  // Timing patterns
  for (let i = 8; i < s - 8; i++) {
    const val = i % 2 === 0;
    setFunctionModule(mat, 6, i, val);
    setFunctionModule(mat, i, 6, val);
  }

  // Dark module
  setFunctionModule(mat, s - 8, 8, true);

  // Alignment patterns
  const pos = ALIGNMENT_POSITIONS[version];
  for (const r of pos) {
    for (const c of pos) {
      if (mat.reserved[r][c]) continue;
      drawAlignmentPattern(mat, r, c);
    }
  }

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (!mat.reserved[8][i]) setFunctionModule(mat, 8, i, false);
    if (!mat.reserved[i][8]) setFunctionModule(mat, i, 8, false);
  }
  for (let i = s - 8; i < s; i++) {
    if (!mat.reserved[8][i]) setFunctionModule(mat, 8, i, false);
    if (!mat.reserved[i][8]) setFunctionModule(mat, i, 8, false);
  }

  // Reserve version info cells (version >= 7)
  if (version >= 7) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        setFunctionModule(mat, i, s - 11 + j, false);
        setFunctionModule(mat, s - 11 + j, i, false);
      }
    }
  }
}

function placeDataBits(mat, codewords) {
  const s = mat.size;
  const bits = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) bits.push((cw >> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;

  for (let right = s - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < s; step++) {
      const r = upward ? s - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (!mat.reserved[r][c]) {
          mat.modules[r][c] = bitIdx < bits.length ? bits[bitIdx] : 0;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }
}

function getFormatBits(maskPattern) {
  // ECC Level M = 00
  const data = (0b00 << 3) | maskPattern;
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let i = 4; i >= 0; i--) {
    if ((rem >> (i + 10)) & 1) {
      rem ^= gen << i;
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function getVersionBits(version) {
  let rem = version << 12;
  const gen = 0b1111100100101;
  for (let i = 5; i >= 0; i--) {
    if ((rem >> (i + 12)) & 1) {
      rem ^= gen << i;
    }
  }
  return (version << 12) | rem;
}

function applyMaskAndFormat(mat, version, maskPattern) {
  const s = mat.size;
  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ][maskPattern];

  const masked = mat.modules.map((row, r) =>
    Int8Array.from(row, (val, c) =>
      mat.reserved[r][c] ? val : val ^ (maskFn(r, c) ? 1 : 0)
    )
  );

  // Format bits (15 bits, MSB first)
  const fmt = getFormatBits(maskPattern);
  const fmtBit = (idx) => (fmt >> idx) & 1;

  for (let i = 0; i <= 5; i++) masked[8][i] = fmtBit(14 - i);
  masked[8][7] = fmtBit(8);
  masked[8][8] = fmtBit(7);
  masked[7][8] = fmtBit(6);
  for (let i = 0; i <= 5; i++) masked[5 - i][8] = fmtBit(5 - i);

  for (let i = 0; i < 7; i++) masked[s - 1 - i][8] = fmtBit(14 - i);
  for (let i = 0; i < 8; i++) masked[8][s - 8 + i] = fmtBit(7 - i);

  if (version >= 7) {
    const vBits = getVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const r = Math.floor(i / 3);
      const c = s - 11 + (i % 3);
      masked[r][c] = bit;
      masked[c][r] = bit;
    }
  }

  return masked;
}

function scoreMask(grid) {
  const s = grid.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive modules in row/col
  for (let r = 0; r < s; r++) {
    let runColor = grid[r][0];
    let runLen = 1;
    for (let c = 1; c < s; c++) {
      if (grid[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < s; c++) {
    let runColor = grid[0][c];
    let runLen = 1;
    for (let r = 1; r < s; r++) {
      if (grid[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < s - 1; r++) {
    for (let c = 0; c < s - 1; c++) {
      const v = grid[r][c];
      if (
        grid[r][c + 1] === v &&
        grid[r + 1][c] === v &&
        grid[r + 1][c + 1] === v
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark ratio
  let dark = 0;
  for (let r = 0; r < s; r++) {
    for (let c = 0; c < s; c++) dark += grid[r][c];
  }
  const pct = (dark * 100) / (s * s);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return penalty;
}

export function generateQrMatrix(text) {
  const utf8 = new TextEncoder().encode(String(text || ""));
  const version = selectVersion(utf8.length);
  const dataCW = encodeBytesToCodewords(utf8, version);
  const fullCW = interleaveBlocks(dataCW, version);

  const size = 17 + version * 4;
  const mat = createEmptyMatrix(size);
  drawFunctionPatterns(mat, version);
  placeDataBits(mat, fullCW);

  let bestGrid = null;
  let bestScore = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMaskAndFormat(mat, version, mask);
    const score = scoreMask(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestGrid = candidate;
    }
  }

  return bestGrid;
}

export function renderQrToCanvas(canvas, text, options = {}) {
  const {
    size = 240,
    quietZone = 3,
    darkColor = "#1d1c19",
    lightColor = "#ffffff",
  } = options;

  const matrix = generateQrMatrix(text);
  const modules = matrix.length;
  const totalModules = modules + quietZone * 2;
  const scale = Math.max(2, Math.floor(size / totalModules));
  const actualSize = totalModules * scale;

  canvas.width = actualSize;
  canvas.height = actualSize;

  const ctx = canvas.getContext("2d");
  ctx.fillStyle = lightColor;
  ctx.fillRect(0, 0, actualSize, actualSize);

  ctx.fillStyle = darkColor;
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(
          (c + quietZone) * scale,
          (r + quietZone) * scale,
          scale,
          scale
        );
      }
    }
  }

  return canvas;
}
