# Auto Design gate + 90-day design credit (issue #460)

Both ship OFF. Tom chose the Nov 29, 2026 designer plans over the Nov 19 rules in the issue (confirmed Dec 20, 2026).

## Rules
- Browsing is open. Only the Auto Design Build action is gated.
- 3 free designs per verified phone, across all accounts. $9.99 adds 5. $169/month or $1,499/year is unlimited.
- A design is counted when saved; running Auto Design spends nothing, but needs a design left.
- Staff and affiliates are exempt.
- Only the $9.99 pack earns the credit: once per phone, on the first submitted kitchen order, when a kitchen design was saved within 90 days of paying.

## Turning it on
1. Deploy cabinet-backend.
2. Set `TWILIO_API_KEY`, `TWILIO_API_SECRET`, `TWILIO_VERIFY_SERVICE_SID` on Railway.
3. Confirm `docs/sql/0297` and `0298` are applied, then run `0320` (cabinet-backend).
4. Set `AUTO_DESIGN_ORDER_CREDIT=on` on Railway.
5. Set `VITE_AUTO_DESIGN_SUBSCRIPTION_GATE=on` on the frontend. The dialog promises the credit, so do step 4 first.

## Known gaps
- A refunded $9.99 pack can still earn the credit (purchases do not record refunds).
- The order shows the credit as part of the discount, not as its own labelled line.
- Stripe returns buyers to `/plans`, not to the design they were working on.
- No App Store / Play Store purchases: there is no native app yet.
