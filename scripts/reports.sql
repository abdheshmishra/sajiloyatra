-- =====================================================================
-- SajiloYatra: ready-made REPORT queries (read-only: they never change data).
--
-- Where to run them:
--   Live database:  Neon console → your project → SQL Editor → paste ONE query → Run
--   Local database: pgAdmin → sajiloyatra → Query Tool
-- Tip: select just one query with the mouse before pressing Run, so only that one runs.
--
-- Notes:
--   - Table and column names have capital letters, so they MUST be in "double quotes".
--   - Times like "CreatedAt" are stored in UTC; "AT TIME ZONE 'Asia/Kathmandu'" shows Nepal time.
--   - Trip dates/times ("TravelDate", "DepartureTime") are already Nepal time.
--   - Change the dates in the WHERE lines to the period you want.
-- =====================================================================


-- 1. QUICK OVERVIEW: how many of everything ------------------------------
SELECT
  (SELECT count(*) FROM "Users" WHERE "Role" = 'Customer')            AS customers,
  (SELECT count(*) FROM "Bookings" WHERE "Status" = 'Confirmed')      AS confirmed_bookings,
  (SELECT count(*) FROM "Bookings" WHERE "Status" = 'Cancelled')      AS cancelled_bookings,
  (SELECT count(*) FROM "BookingSeats" s JOIN "Bookings" b ON b."Id" = s."BookingId"
     WHERE b."Status" = 'Confirmed')                                  AS seats_sold,
  (SELECT coalesce(sum("TotalAmount"), 0) FROM "Bookings" WHERE "Status" = 'Confirmed') AS total_sales_rs,
  (SELECT coalesce(sum("TotalAmount"), 0) FROM "Bookings"
     WHERE "Status" = 'Confirmed' AND "PaymentStatus" = 'Paid')       AS cash_received_rs,
  (SELECT coalesce(sum("TotalAmount"), 0) FROM "Bookings"
     WHERE "Status" = 'Confirmed' AND "PaymentStatus" = 'Unpaid')     AS still_to_collect_rs;


-- 2. DAILY SALES: bookings and money per day (by booking date, Nepal time) --
SELECT
  ("CreatedAt" AT TIME ZONE 'Asia/Kathmandu')::date   AS booking_date,
  count(*)                                            AS bookings,
  sum("TotalAmount")                                  AS sales_rs,
  sum(CASE WHEN "PaymentStatus" = 'Paid' THEN "TotalAmount" ELSE 0 END) AS paid_rs
FROM "Bookings"
WHERE "Status" = 'Confirmed'
  AND "CreatedAt" >= now() - interval '30 days'
GROUP BY 1
ORDER BY 1 DESC;


-- 3. SALES BY ROUTE: which routes earn the most ----------------------------
SELECT
  fc."Name" || ' → ' || tc."Name"   AS route,
  count(DISTINCT b."Id")            AS bookings,
  count(s."Id")                     AS seats_sold,
  sum(s."Fare")                     AS sales_rs
FROM "Bookings" b
JOIN "BookingSeats" s ON s."BookingId" = b."Id"
JOIN "Trips"  t  ON t."Id"  = b."TripId"
JOIN "Routes" r  ON r."Id"  = t."RouteId"
JOIN "Cities" fc ON fc."Id" = r."FromCityId"
JOIN "Cities" tc ON tc."Id" = r."ToCityId"
WHERE b."Status" = 'Confirmed'
GROUP BY 1
ORDER BY sales_rs DESC;


-- 4. SALES BY OPERATOR: what each bus company sold (useful for settling money) --
SELECT
  o."Name"                          AS operator,
  count(DISTINCT b."Id")            AS bookings,
  count(s."Id")                     AS seats_sold,
  sum(s."Fare")                     AS sales_rs,
  sum(CASE WHEN b."PaymentStatus" = 'Paid' THEN s."Fare" ELSE 0 END) AS paid_rs
FROM "Bookings" b
JOIN "BookingSeats" s ON s."BookingId" = b."Id"
JOIN "Trips"     t ON t."Id" = b."TripId"
JOIN "Buses"     bu ON bu."Id" = t."BusId"
JOIN "Operators" o ON o."Id" = bu."OperatorId"
WHERE b."Status" = 'Confirmed'
GROUP BY o."Name"
ORDER BY sales_rs DESC;


-- 5. TODAY'S AND TOMORROW'S DEPARTURES with seats sold (occupancy) --------
SELECT
  t."TravelDate",
  t."DepartureTime",
  fc."Name" || ' → ' || tc."Name"   AS route,
  o."Name"                          AS operator,
  bu."BusNumber",
  (SELECT count(*) FROM "Seats" se WHERE se."BusId" = bu."Id")                 AS total_seats,
  (SELECT count(*) FROM "BookingSeats" bs JOIN "Bookings" b ON b."Id" = bs."BookingId"
     WHERE bs."TripId" = t."Id" AND bs."IsActive" AND b."Status" = 'Confirmed') AS seats_sold
FROM "Trips" t
JOIN "Buses"     bu ON bu."Id" = t."BusId"
JOIN "Operators" o  ON o."Id"  = bu."OperatorId"
JOIN "Routes"    r  ON r."Id"  = t."RouteId"
JOIN "Cities"    fc ON fc."Id" = r."FromCityId"
JOIN "Cities"    tc ON tc."Id" = r."ToCityId"
WHERE t."TravelDate" BETWEEN (now() AT TIME ZONE 'Asia/Kathmandu')::date
                         AND (now() AT TIME ZONE 'Asia/Kathmandu')::date + 1
ORDER BY t."TravelDate", t."DepartureTime";


-- 6. PASSENGER LIST for one bus departure (give this to the operator) -----
--    Find the trip id with query 5 (add t."Id" to it) or from the admin panel, then change 126 below.
SELECT
  se."Label"          AS seat,
  bs."PassengerName",
  b."ContactPhone",
  b."TicketCode",
  bp."Name"           AS boarding_point,
  dp."Name"           AS dropping_point,
  b."PaymentStatus"
FROM "BookingSeats" bs
JOIN "Bookings"   b  ON b."Id"  = bs."BookingId"
JOIN "Seats"      se ON se."Id" = bs."SeatId"
JOIN "RouteStops" bp ON bp."Id" = b."BoardingStopId"
JOIN "RouteStops" dp ON dp."Id" = b."DroppingStopId"
WHERE bs."TripId" = 126
  AND bs."IsActive" AND b."Status" = 'Confirmed'
ORDER BY se."Row", se."Column";


-- 7. NEW CUSTOMERS per day, and who logged in recently ---------------------
SELECT
  ("CreatedAt" AT TIME ZONE 'Asia/Kathmandu')::date AS joined_on,
  count(*)                                          AS new_customers
FROM "Users"
WHERE "Role" = 'Customer' AND "CreatedAt" >= now() - interval '30 days'
GROUP BY 1
ORDER BY 1 DESC;

SELECT "FullName", "Phone", "Email",
       "CreatedAt"   AT TIME ZONE 'Asia/Kathmandu' AS joined,
       "LastLoginAt" AT TIME ZONE 'Asia/Kathmandu' AS last_login
FROM "Users"
WHERE "Role" = 'Customer'
ORDER BY "LastLoginAt" DESC NULLS LAST
LIMIT 50;


-- 8. TOP CUSTOMERS by money spent -----------------------------------------
SELECT u."FullName", u."Phone",
       count(b."Id")        AS bookings,
       sum(b."TotalAmount") AS spent_rs
FROM "Users" u
JOIN "Bookings" b ON b."UserId" = u."Id" AND b."Status" = 'Confirmed'
GROUP BY u."Id", u."FullName", u."Phone"
ORDER BY spent_rs DESC
LIMIT 20;


-- 9. CANCELLATIONS with reasons --------------------------------------------
SELECT b."TicketCode", u."FullName", b."ContactPhone", b."TotalAmount",
       b."CancelledAt" AT TIME ZONE 'Asia/Kathmandu' AS cancelled_at,
       b."CancelReason"
FROM "Bookings" b
JOIN "Users" u ON u."Id" = b."UserId"
WHERE b."Status" = 'Cancelled'
ORDER BY b."CancelledAt" DESC
LIMIT 50;


-- 10. UNPAID TICKETS for upcoming trips (cash still to collect) ------------
SELECT b."TicketCode", b."ContactName", b."ContactPhone", b."TotalAmount",
       t."TravelDate", t."DepartureTime",
       fc."Name" || ' → ' || tc."Name" AS route
FROM "Bookings" b
JOIN "Trips"  t  ON t."Id"  = b."TripId"
JOIN "Routes" r  ON r."Id"  = t."RouteId"
JOIN "Cities" fc ON fc."Id" = r."FromCityId"
JOIN "Cities" tc ON tc."Id" = r."ToCityId"
WHERE b."Status" = 'Confirmed' AND b."PaymentStatus" = 'Unpaid'
  AND t."TravelDate" >= (now() AT TIME ZONE 'Asia/Kathmandu')::date
ORDER BY t."TravelDate", t."DepartureTime";


-- 11. FIND ONE TICKET by code or phone (customer calls for help) -----------
SELECT b."TicketCode", b."Status", b."PaymentStatus", b."ContactName", b."ContactPhone",
       b."TotalAmount", t."TravelDate", t."DepartureTime",
       string_agg(se."Label" || ' ' || bs."PassengerName", ', ') AS seats
FROM "Bookings" b
JOIN "Trips" t ON t."Id" = b."TripId"
JOIN "BookingSeats" bs ON bs."BookingId" = b."Id"
JOIN "Seats" se ON se."Id" = bs."SeatId"
WHERE b."TicketCode" = 'SY7K2M9QXA'          -- or: b."ContactPhone" = '9800000002'
GROUP BY b."Id", t."Id";


-- 12. OTP LOGIN ACTIVITY (last 24 h): codes sent and used ------------------
SELECT count(*)                                   AS codes_sent,
       count(*) FILTER (WHERE "UsedAt" IS NOT NULL) AS codes_used,
       count(DISTINCT "Phone")                    AS different_numbers
FROM "OtpCodes";
