// Camera wrapper — getUserMedia with facing mode + mirror control (FR-009)
export interface CameraHandle {
  stream: MediaStream;
  stop(): void;
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, rej) => setTimeout(() => rej(new DOMException(label, "TimeoutError")), ms)),
  ]);
}

export async function openCamera(facingMode: "user" | "environment" = "user"): Promise<CameraHandle> {
  // Try ideal constraints first; on phones some devices hang or reject exact combos —
  // fall back to bare facingMode, then to any camera. Each attempt gets a 10s timeout.
  const attempts: MediaStreamConstraints[] = [
    { video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
    { video: { facingMode }, audio: false },
    { video: true, audio: false },
  ];
  let lastErr: unknown = null;
  for (const constraints of attempts) {
    try {
      const stream = await withTimeout(
        navigator.mediaDevices.getUserMedia(constraints),
        10000,
        "Kamera mengambil masa terlalu lama untuk dibuka"
      );
      return { stream, stop: () => stream.getTracks().forEach((t) => t.stop()) };
    } catch (err) {
      lastErr = err;
      if ((err as DOMException)?.name === "NotAllowedError") throw err; // permission — no point retrying
    }
  }
  throw lastErr ?? new DOMException("Kamera tidak dapat dibuka", "NotFoundError");
}

export function permissionErrorMessage(err: unknown): string {
  const name = (err as DOMException)?.name ?? "";
  if (name === "TimeoutError") return (err as DOMException).message + ". Tutup aplikasi lain yang menggunakan kamera, pastikan tiada popup kebenaran tertangguh, dan cuba lagi.";
  if (name === "NotAllowedError") return "Kebenaran kamera ditolak. Sila benarkan akses kamera dalam tetapan pelayar.";
  if (name === "NotFoundError") return "Kamera tidak ditemui pada peranti ini.";
  if (name === "NotReadableError") return "Kamera sedang digunakan oleh aplikasi lain.";
  return "Kamera tidak dapat dibuka. Cuba lagi.";
}
