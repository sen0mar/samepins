# 0005: Argon2id from Node itself

- **Date:** 30 Dec 2026
- **Status:** accepted. Replaces the hashing library of [0003](0003-passwords-and-google-sign-in.md), nothing else in it

## Context
0003 chose Argon2id through `@node-rs/argon2`, a library compiled for each kind of machine. Our API image is one bundled JavaScript file without `node_modules`, built on one kind of machine for another (arm64, Alpine). A compiled file can't go into that bundle: the image build would have to fetch and copy the right one. Since then Node got Argon2 of its own: `crypto.argon2`, in Node 24.7 and later, documented as stable (checked 30 Dec 2026).

## Decision
Hash with `crypto.argon2`. The method and its settings stay as in 0003: Argon2id, 19 MiB, 2 iterations, 1 lane. Hashes are stored in the usual format (`$argon2id$v=19$m=…,t=…,p=…$salt$hash`), which other Argon2 libraries read too.

## Alternatives
- **`@node-rs/argon2`:** reads and writes the stored format by itself, but needs the extra step in the image, for every update.

## Consequences
- One dependency less, and nothing compiled in the image.
- We write and read the stored format ourselves: a few lines, tested with a hash made by another implementation.
- The settings are in each hash, so they can be raised later.
