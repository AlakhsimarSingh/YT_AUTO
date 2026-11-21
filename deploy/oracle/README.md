# Running Willowmere on Oracle Cloud (free, 24/7)

The pipeline runs on an Oracle Cloud **Always Free** ARM server: 4 cores, 24 GB of memory, about 200 GB of disk, permanently free. It has no GPU: voices run on the CPU and frames are rendered in software. That's slower than a laptop, but it never sleeps. Check Oracle's free-tier page when you sign up: limits change.

## 1. Create the server (about 20 minutes, once)

1. Sign up at **cloud.oracle.com**. A card is asked for to confirm who you are; Always Free resources aren't charged. Pick a home region near you; it can't be changed later, and some regions run out of free ARM capacity (if creating the server fails with "out of capacity", try again later or another availability domain).
2. **Compute → Instances → Create instance**:
   - Image: **Canonical Ubuntu 24.04** (aarch64).
   - Shape: **Ampere → VM.Standard.A1.Flex**, **4 OCPUs, 24 GB memory**. Check the "Always Free-eligible" label.
   - Boot volume: 100–200 GB.
   - Networking: the defaults (a public IP, SSH only). Don't open any other ports: the dashboard will be reached privately (Phase 2).
   - SSH keys: "Generate a key pair for me" and **download the private key**.
3. Note the server's public IP.

### 1b. If it says "Out of capacity": let the laptop keep trying

Free ARM servers are often sold out, and spare ones come back at random times. `deploy/oracle/create-instance.ts` asks Oracle for the server once a minute, with exactly the settings above, and stops as soon as it gets one. It prints the IP, and the dashboard's Activity shows it too. It needs an **API key** (separate from the SSH key):

1. Console: **profile icon (top right) → My profile → API keys → Add API key → Generate API key pair → Download private key** (a `.pem` file) → **Add**.
2. Oracle then shows a short config text (`[DEFAULT]`, `user=`, `fingerprint=`, `tenancy=`, `region=`, `key_file=`). Save it as `C:\Users\<you>\.oci\config` (a file named `config` with no extension, in a new folder `.oci`), and change the `key_file=` line to where the `.pem` is, for example `key_file=C:/Users/<you>/.oci/oci-api-key.pem`.
3. Check it: `npm run oracle:create -- --check`. It should print "Key accepted", the subnet and the Ubuntu image.
4. Start it: `npm run oracle:create -- --ssh-key "C:/Users/<you>/Downloads/ssh-key-XXXX.key.pub"` (the **.pub** file saved from the instance form). Leave the window open and the laptop awake. It can take hours, sometimes a few days.

Options: `--ocpus 2 --memory 12` for a smaller server, `--every 120` to try less often. If an instance called `willowmere` already exists, it does nothing. Never share the `.pem` or the SSH private key; the script only reads them on your machine.

## 2. Get the project onto it

The server pulls the project from git. Put the project in a **private** GitHub repository (free), then on your PC:

```
ssh -i path\to\private.key ubuntu@<server-ip>
```

and on the server:

```
curl -fsSL https://raw.githubusercontent.com/<you>/<repo>/main/deploy/oracle/setup.sh -o setup.sh
bash setup.sh https://github.com/<you>/<repo>.git
```

(A private repo needs a GitHub access token in the URL, or an SSH deploy key; the script prints what's missing if cloning fails.)

## 3. Keys and the benchmark

```
nano ~/willowmere/pipeline/.env      # LLM endpoint and key (see .env.example)
source ~/.profile
cd ~/willowmere && npm run pipeline:bench
```

The benchmark renders 150 frames and records three voice lines, then says how many episodes a week the server can make. We need at least 3.

## What runs where

| Work | On the server |
|---|---|
| LLM agents (writing, directing, critique) | Free Gemini / Gemma API: the server only waits for replies |
| Voices (Chatterbox) and checking them (Whisper) | CPU |
| Rendering | CPU, software graphics (`REMOTION_GL=swangle`) |
| Publishing and analytics | Network only |

New voice lines made on the server's CPU differ very slightly from what a GPU would make from the same seed. Existing takes are kept as files, so nothing already made changes (see docs/REPRODUCING.md).
