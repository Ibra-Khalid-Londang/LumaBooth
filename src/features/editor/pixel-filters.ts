type Matrix = number[];
const identity: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

function mix(matrix: Matrix, amount: number): Matrix {
  return matrix.map((value, i) => identity[i] + (value - identity[i]) * amount);
}

export function filterMatrices(css: string): Matrix[] {
  return Array.from(css.matchAll(/([a-z-]+)\(([-.\d]+)(deg|%)?\)/g), ([, name, raw, unit]) => {
    const value = Number(raw) / (unit === "%" ? 100 : 1);
    switch (name) {
      case "brightness": return [value, 0, 0, 0, 0, value, 0, 0, 0, 0, value, 0];
      case "contrast": { const offset = 127.5 * (1 - value); return [value, 0, 0, offset, 0, value, 0, offset, 0, 0, value, offset]; }
      case "grayscale": return mix([.2126, .7152, .0722, 0, .2126, .7152, .0722, 0, .2126, .7152, .0722, 0], value);
      case "sepia": return mix([.393, .769, .189, 0, .349, .686, .168, 0, .272, .534, .131, 0], value);
      case "saturate": return [
        .213 + .787 * value, .715 - .715 * value, .072 - .072 * value, 0,
        .213 - .213 * value, .715 + .285 * value, .072 - .072 * value, 0,
        .213 - .213 * value, .715 - .715 * value, .072 + .928 * value, 0,
      ];
      case "hue-rotate": {
        const c = Math.cos(value * Math.PI / 180), s = Math.sin(value * Math.PI / 180);
        return [
          .213 + c * .787 - s * .213, .715 - c * .715 - s * .715, .072 - c * .072 + s * .928, 0,
          .213 - c * .213 + s * .143, .715 + c * .285 + s * .140, .072 - c * .072 - s * .283, 0,
          .213 - c * .213 - s * .787, .715 - c * .715 + s * .715, .072 + c * .928 + s * .072, 0,
        ];
      }
      default: return identity;
    }
  });
}

// Fallback for browsers without Canvas 2D filter; CSS preview still runs on the compositor.
export function filterPixels(pixels: Uint8ClampedArray, css: string) {
  const matrices = filterMatrices(css);
  const clamp = (value: number) => Math.min(255, Math.max(0, value));
  for (let i = 0; i < pixels.length; i += 4) {
    let r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    for (const m of matrices) {
      const nextR = clamp(m[0] * r + m[1] * g + m[2] * b + m[3]);
      const nextG = clamp(m[4] * r + m[5] * g + m[6] * b + m[7]);
      b = clamp(m[8] * r + m[9] * g + m[10] * b + m[11]);
      r = nextR; g = nextG;
    }
    pixels[i] = r; pixels[i + 1] = g; pixels[i + 2] = b;
  }
}
