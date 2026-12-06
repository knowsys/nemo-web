import { NemoRunner } from "./NemoRunner";
import { toPostedError } from "./diagnostics";

console.info("[webWorker.ts] Starting WebWorker");

const nemoRunner = new NemoRunner();

onmessage = async (event) => {
  const { taskID, functionName, args } = event.data as {
    taskID: number;
    functionName: string;
    args: any[];
  };

  console.debug("[webWorker.ts] Running function inside worker", {
    taskID,
    functionName,
    args,
  });

  let value;
  let isError = false;

  try {
    value = await (nemoRunner as any)[functionName](...args);
  } catch (error: any) {
    isError = true;
    console.error("[webWorker.ts] Error in web worker:", error);

    // The engine's errors carry their diagnostics, which posting an error would lose
    value = toPostedError(error);
  }

  console.info("[webWorker.ts] Returning from worker", {
    taskID,
    functionName,
    isError,
    value,
  });

  postMessage({
    taskID,
    isError,
    value,
  });
};

// Signal that the web worker initialization is finished
postMessage({
  taskID: 0,
  isError: false,
  value: undefined,
});
