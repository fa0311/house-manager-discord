import { spawn } from "node:child_process";

// Signs a profile with a certificate an iPhone already trusts, so that the iPhone shows who the profile is
// from as verified. `certificate` is a file with the certificate and the ones above it, and both files are
// read each time, since the certificate is renewed while the bot runs.
export const createProfileSigner =
  ({ certificate, key }: { certificate: string; key: string }) =>
  (profile: string) =>
    new Promise<Buffer>((resolve, reject) => {
      const openssl = spawn(
        "openssl",
        // `-certfile` puts the certificates above ours into the signature, and `-nodetach` the profile itself.
        ["smime", "-sign", "-signer", certificate, "-inkey", key, "-certfile", certificate, "-nodetach", "-outform", "der"],
        { stdio: ["pipe", "pipe", "pipe"] },
      );
      const signed: Buffer[] = [];
      const complaints: Buffer[] = [];
      openssl.stdout.on("data", (chunk: Buffer) => signed.push(chunk));
      openssl.stderr.on("data", (chunk: Buffer) => complaints.push(chunk));
      openssl.on("error", reject);
      openssl.on("close", (code) => {
        if (code === 0) {
          resolve(Buffer.concat(signed));
        } else {
          reject(new Error(`openssl could not sign the profile: ${Buffer.concat(complaints).toString()}`));
        }
      });
      openssl.stdin.on("error", reject);
      openssl.stdin.end(profile);
    });
