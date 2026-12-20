import * as W from "./web-ifc-api.js";
import { extract } from "./building-core.js";
self.onmessage = async ({ data }) => {
  try {
    const api = new W.IfcAPI();
    api.SetWasmPath("/", true);
    await api.Init(undefined, true);
    self.postMessage({ pieces: await extract(W, api, data) });
  } catch {
    self.postMessage({
      error: "IFC 형상 해석에 실패했습니다. 모델과 모듈 설치를 확인하세요.",
    });
  }
};
