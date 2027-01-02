# Backend: flows (checkout, webhook, publish, photo upload)

## Flows

### Checkout

```mermaid
sequenceDiagram
    autonumber
    actor B as Buyer (browser)
    participant CF as CloudFront
    participant API as API (checkout)
    participant DB as Postgres
    participant S as Stripe (seller account)
    B->>CF: POST /api/v1/checkout {guideCode, waiverTextId, waiverAccepted, residenceCountry?, locale}
    CF->>API: + CloudFront-Viewer-Country, -Address
    API->>DB: load buyer, guide, seller, current waiver text
    API->>API: guards (EU x2, 18+, not owned, not own, demo fence, consent)
    API->>API: computeSaleSplit(price, VAT rate, 20%)
    alt pending purchase already exists
        API->>S: reuse open session (same terms) or expire it and continue
    end
    API->>S: checkout.sessions.create(application_fee_amount, signed metadata) [Stripe-Account, idempotency key]
    S-->>API: session id + URL
    API->>DB: INSERT pending purchase (session id, money, evidence, consent)
    API-->>B: {checkoutUrl}
    B->>S: pays on Stripe Checkout (3-D Secure)
    S-->>B: redirect to the reader ?purchase=id
    loop until paid (webhook)
        B->>CF: GET /api/v1/purchases/:id
    end
```

### Stripe webhook

```mermaid
sequenceDiagram
    autonumber
    participant S as Stripe
    participant API as API (webhooks)
    participant DB as Postgres
    participant Q as pg-boss
    S->>API: POST /api/webhooks/stripe/live (raw body, signature)
    API->>API: constructEvent (signature, mode check)
    API->>DB: event id already in stripe_events?
    alt already processed
        API-->>S: 200
    else new
        API->>S: fetch extra data (PaymentIntent + charge)
        API->>DB: BEGIN
        API->>DB: INSERT stripe_events ON CONFLICT DO NOTHING
        alt row inserted
            API->>DB: apply (purchase paid / seller status / refund / dispute)
            API->>Q: enqueue emails, evidence jobs (same transaction)
        end
        API->>DB: COMMIT
        API-->>S: 200
    end
    Note over API,S: any error → ROLLBACK → 500 → Stripe retries (3 days)
```

### Publish

```mermaid
sequenceDiagram
    autonumber
    actor Sel as Seller
    participant API as API (publishing)
    participant DB as Postgres
    participant Q as pg-boss
    participant CF as CloudFront
    Sel->>API: POST /api/v1/guides/:id/publish
    API->>DB: load draft version, photos, seller account
    API->>API: requirements checklist
    API->>DB: photo-hash candidates (4 split indexes, ≤ 3 bits)
    alt photo matches another seller
        API->>DB: automated decision block_publish
        API->>Q: statement-of-reasons email
        API-->>Sel: 422 PHOTO_MATCHES_OTHER_SELLER
    else clean
        API->>DB: BEGIN: draft→published, old→superseded, copy fields to guides, audit
        API->>Q: publish.checks + cdn.invalidate (same transaction)
        API->>DB: COMMIT
        API-->>Sel: 200 live
        Q->>API: publish.checks: text, EXIF, route (flag only)
        Q->>API: cdn.invalidate (deduplicated 1 min)
        API->>CF: CreateInvalidation (guide + profile, 4 languages)
    end
```

### Photo upload

```mermaid
sequenceDiagram
    autonumber
    actor U as User (browser)
    participant API as API (photos)
    participant DB as Postgres
    participant S3 as S3
    participant L as Photo Lambda
    participant SQS as SQS "photo ready"
    U->>API: POST /api/v1/photos/uploads {purpose, type, bytes}
    API->>DB: quota check, INSERT photo (uploading)
    API-->>U: presigned POST (incoming/<id>, ≤ 20 MB, image types)
    U->>S3: upload
    S3->>L: object created event
    L->>L: rotate, sizes, blur, phash, EXIF flag, GPS, strip EXIF
    L->>S3: write photos/<id>/{thumb,screen,blur}.webp + og.jpg
    L->>SQS: PhotoReady {id, phash, gps?, …}
    L->>S3: delete original (last, so a crash before it is tried again)
    SQS->>API: long-poll consumer (either pod)
    API->>DB: UPDATE photo SET ready … WHERE status = 'uploading'
    API->>SQS: delete message
    loop every 2 s while processing
        U->>API: GET /api/v1/photos?ids=
    end
    API-->>U: ready + signed thumb URL + GPS suggestion (owner only)
```
