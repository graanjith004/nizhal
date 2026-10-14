import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "./index";

// Shared, memoized selectors. Plain `useSelector(state => state.x.items.filter(...))`
// returns a brand-new array every render, which react-redux flags as a warning and
// forces every subscribed component to re-render even when nothing relevant changed.
// createSelector caches by its inputs, so the same filtered array reference is
// returned across renders until addresses or the signed-in user actually change.
//
// These take no external argument (they read the current user id from state
// themselves), so a single shared instance is safe to reuse from any number of
// components without the cross-instance cache-thrashing that a parameterized
// selector would need a factory (useMemo-per-component) to avoid.

const selectAddressItems = (state: RootState) => state.addresses.items;
const selectCurrentUserId = (state: RootState) => state.user.id;

export const selectSavedAddressesForCurrentUser = createSelector(
  [selectAddressItems, selectCurrentUserId],
  (items, userId) => items.filter((a) => a.ownerId === userId),
);
