# Ratings rules

The `ratings` rules proposed here are now part of [`firestore.rules`](../firestore.rules) (the `ratings/{ratingId}` block), with emulator tests in `tests/firestore.rules.test.mjs` (the "ratings" suite). That file is the only official version, so this page just points there.

Two changes from the original proposal:
- Reading a rating that doesn't exist is allowed. `submitRating()`'s transaction reads the rating first, and without this, every first rating was denied.
- Reviews customers wrote about a caregiver (`role == "customer"`) can be read by any signed-in user. Customers see a caregiver's average through `subscribeToCaregiverReviews()`. Ratings caregivers write about customers stay private to the two people on that job.
