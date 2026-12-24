# ADR 005 — Geography, delivery zones and serviceability

- Status: Accepted (Phase 1)
- Date: 2026-11-25

## Context

Delivery eligibility must not rely on city-name matching. The spec allows PostGIS "when
necessary". The development database (embedded PostgreSQL) has no PostGIS, and no geocoding
provider has been chosen.

## Decision

1. Hierarchy: `City` → `ServiceArea` → `DeliveryZone`, with `Kitchen` linked to service areas.
   Nothing is hard-coded to Kragujevac; a second city is data only.
2. Zones store a validated GeoJSON `Polygon` or `MultiPolygon` (WGS84) in `jsonb`, plus a
   bounding box in indexed decimal columns. Serviceability filters by bounding box in SQL, then
   runs an exact point-in-polygon test (with holes) in the API. This is exact and fast for tens
   of zones. Switch to PostGIS `geography` + GiST when zone counts or spatial queries grow.
3. An address is serviceable when its coordinates fall inside an active zone of an active
   service area in an active city. The matched zone is stored on the address and re-checked at
   checkout (zones can change).
4. Coordinates come from the customer pinning the location on a map (web: Leaflet; mobile:
   native map) or device location, with explicit correction. A `GeocodingProvider` port exists
   for search-as-you-type once a provider is contracted; no fake geocoder is shipped.
5. Coordinates are personal data: addresses are only returned to their owner and to staff with
   `customers.read`; drivers will receive stop-level data only (Phase 6).

## Consequences

- Demo zones in seed data are labelled as demos and are not operational approvals.
- OpenStreetMap public tiles are acceptable for development only.
- Since 2026-12-24 the website's `/delivery-areas` shows the active zones on a map
  (`GET /v1/public/delivery-zones`, outlines only) and checks the point under the pin with the same
  public serviceability endpoint. The point is not stored.
