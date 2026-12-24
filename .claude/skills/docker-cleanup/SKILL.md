---
name: docker-cleanup
description: Find what Docker and local Kubernetes (k3d, minikube) no longer need on this laptop, and delete it after the user agrees. Use when the user asks what containers, clusters, images or volumes can go, to free disk space or memory, or to clean up Docker.
argument-hint: "[containers | clusters | images | volumes]"
---
# Clean up Docker and local clusters: $ARGUMENTS

Only this laptop: never run `kubectl`, `helm` or `aws` here, they can point at the real server.

1. **Report:** `node .claude/skills/docker-cleanup/report.mjs`. It changes nothing and sorts everything into REMOVE, ASK and KEEP, each with its reason and command. Arguments given → use only those kinds, but say if another kind has something to remove.
2. **Look inside every ASK item before you suggest deleting it:**
   - a volume, or the volumes of a cluster or container (deleting it takes them too, except a container's named ones): `.claude/skills/docker-cleanup/look.sh <volume>` (read-only; prints table names and row counts, never the rows). Run several at the same time.
   - an image or container: also say what it is and which project it seems to belong to.
   - rows, files or pods you can't explain count as real data. So does a volume the script can't open.
3. **Answer in one message:** what can go and why, what stays (short), and what holds data or belongs to another project, with what you found in it. Then ask one question that names everything you would delete, and say that it can't be undone.
4. **Delete only what the user agreed to**, with the commands from the report: clusters first, then containers, images and volumes. Something new shows up → ask again. Never use `prune`, `-f` or a wildcard: they also take what nobody looked at. A refused command means something still uses it: find out what. "No such image" for the later ids of an untagged image is fine: Docker already deleted those build steps with the first one.
5. **Check:** run the report again. Give the space freed from its DISK part, before and after: most images share their content, so their sizes don't add up. Tell the user what to run next if it applies (`docker compose up -d`, `deploy/k3d/up.sh`).

Good to know:
- An image that is deleted can be downloaded or built again. A volume can't.
- The build cache is often the biggest part. Clearing it (`docker builder prune`, the one allowed prune) loses no data but makes the next builds slower: suggest it only when disk space is short, and ask first.
- Something sorted wrongly → fix the rule in `sort.mjs`, with a test first in `sort.test.mjs`.
