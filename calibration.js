export function calibrate(input) {
  const keys = [
    "schema",
    "synthetic",
    "count",
    "walkMetres",
    "walkSeconds",
    "deskSeconds",
  ];
  if (
    !input ||
    Object.keys(input).length !== keys.length ||
    input.schema !== "synthetic-aggregate/1" ||
    input.synthetic !== true ||
    !Number.isSafeInteger(input.count) ||
    input.count < 20 ||
    keys.slice(3).some((k) => !Number.isFinite(input[k]) || input[k] <= 0)
  )
    throw Error("합성 집계 형식 오류");
  const pace = input.walkMetres / input.walkSeconds,
    deskMean = input.deskSeconds / input.count;
  if (!(pace >= 0.6 && pace <= 1.8 && deskMean >= 5 && deskMean <= 180))
    throw Error("보정 범위 초과");
  return { synthetic: true, pace, deskMean };
}
