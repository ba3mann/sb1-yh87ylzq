// Consistent color generation function used across components
export const generateColor = (index: number): string => {
  const hue = (index * 137.5) % 360;
  const adjustedHue = (hue > 330 || hue < 30) ? (hue + 60) % 360 : hue;
  return `hsl(${adjustedHue}, 70%, 60%)`;
};