# Proposed Firestore rules for ratings

Add this match block inside the existing `match /databases/{database}/documents` block. It uses the existing top-level `requestPath(id)` helper. This is a proposal only; `firestore.rules` is intentionally unchanged.

```firestore
match /ratings/{ratingId} {
  function completedRequest(requestId) {
    return exists(requestPath(requestId))
      && get(requestPath(requestId)).data.status == "completed";
  }

  allow read: if signedIn()
    && (resource.data.fromId == request.auth.uid
      || resource.data.toId == request.auth.uid);

  allow create: if signedIn()
    && request.resource.data.keys().hasOnly([
      "requestId", "fromId", "toId", "role", "stars", "comment", "createdAt"
    ])
    && request.resource.data.keys().hasAll([
      "requestId", "fromId", "toId", "role", "stars", "comment", "createdAt"
    ])
    && ratingId == request.resource.data.requestId + "_" + request.resource.data.role
    && request.resource.data.role in ["customer", "caregiver"]
    && request.resource.data.stars is int
    && request.resource.data.stars >= 1
    && request.resource.data.stars <= 5
    && request.resource.data.comment is string
    && request.resource.data.comment.size() <= 300
    && request.resource.data.createdAt == request.time
    && request.resource.data.fromId != request.resource.data.toId
    && completedRequest(request.resource.data.requestId)
    && (
      (request.resource.data.role == "customer"
        && get(requestPath(request.resource.data.requestId)).data.ownerId == request.auth.uid
        && request.resource.data.fromId == request.auth.uid
        && get(requestPath(request.resource.data.requestId)).data.caregiverId == request.resource.data.toId)
      ||
      (request.resource.data.role == "caregiver"
        && get(requestPath(request.resource.data.requestId)).data.caregiverId == request.auth.uid
        && request.resource.data.fromId == request.auth.uid
        && get(requestPath(request.resource.data.requestId)).data.ownerId == request.resource.data.toId)
    );

  // The deterministic ID enforces one rating per role per request. Ratings
  // are immutable after submission.
  allow update, delete: if false;
}
```

`subscribeToRatingsFor(userId)` makes two equality queries (`toId` and `fromId`), so the read rule limits each returned document to ratings where the signed-in user is a participant. The app sanitizes comments with `sanitizeFreeText` before writing; the rule also enforces the maximum length.
