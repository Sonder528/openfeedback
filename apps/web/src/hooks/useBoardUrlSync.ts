import { useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFeedbackStore } from '../stores/feedbackStore';
import type { PostStatus } from '@openfeedback/shared';

const VALID_SORT_VALUES = ['newest', 'oldest', 'score', 'trending'] as const;
const VALID_STATUS_VALUES: PostStatus[] = ['open', 'under review', 'planned', 'in progress', 'complete', 'closed'];

type SortValue = typeof VALID_SORT_VALUES[number];

interface FilterState {
  searchQuery: string;
  statusFilter: PostStatus | null;
  categoryFilter: string | null;
  sortBy: SortValue;
}

function isValidSortValue(value: string): value is SortValue {
  return VALID_SORT_VALUES.includes(value as SortValue);
}

function isValidStatusValue(value: string): value is PostStatus {
  return VALID_STATUS_VALUES.includes(value as PostStatus);
}

function safeDecodeURIComponent(encoded: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
}

function areStatesEqual(a: FilterState, b: FilterState): boolean {
  return (
    a.searchQuery === b.searchQuery &&
    a.statusFilter === b.statusFilter &&
    a.categoryFilter === b.categoryFilter &&
    a.sortBy === b.sortBy
  );
}

export function useBoardUrlSync() {
  const [searchParams, setSearchParams] = useSearchParams();
  
  const {
    searchQuery,
    statusFilter,
    categoryFilter,
    sortBy,
    setSearchQuery,
    setStatusFilter,
    setCategoryFilter,
    setSortBy,
  } = useFeedbackStore();

  const isInitializing = useRef(true);
  const isUpdatingFromUrl = useRef(false);
  const lastSyncedState = useRef<FilterState | null>(null);

  const getCurrentStoreState = useCallback((): FilterState => ({
    searchQuery,
    statusFilter,
    categoryFilter,
    sortBy,
  }), [searchQuery, statusFilter, categoryFilter, sortBy]);

  const getUrlState = useCallback((): FilterState => {
    const search = searchParams.get('search');
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const sort = searchParams.get('sort');

    return {
      searchQuery: search ? safeDecodeURIComponent(search) : '',
      statusFilter: status && isValidStatusValue(status) ? status : null,
      categoryFilter: category && category.trim() ? category.trim() : null,
      sortBy: sort && isValidSortValue(sort) ? sort : 'newest',
    };
  }, [searchParams]);

  const updateUrlFromState = useCallback((state: FilterState) => {
    if (isUpdatingFromUrl.current) return;
    if (lastSyncedState.current && areStatesEqual(lastSyncedState.current, state)) {
      return;
    }

    const params = new URLSearchParams();

    if (state.searchQuery && state.searchQuery.trim()) {
      params.set('search', encodeURIComponent(state.searchQuery.trim()));
    }
    if (state.statusFilter) {
      params.set('status', state.statusFilter);
    }
    if (state.categoryFilter && state.categoryFilter.trim()) {
      params.set('category', state.categoryFilter.trim());
    }
    if (state.sortBy && state.sortBy !== 'newest') {
      params.set('sort', state.sortBy);
    }

    const currentParamsString = searchParams.toString();
    const newParamsString = params.toString();

    if (currentParamsString !== newParamsString) {
      setSearchParams(params, { replace: true });
      lastSyncedState.current = { ...state };
    }
  }, [searchParams, setSearchParams]);

  const updateStateFromUrl = useCallback((urlState: FilterState) => {
    const currentState = getCurrentStoreState();
    
    if (areStatesEqual(urlState, currentState)) {
      return;
    }

    isUpdatingFromUrl.current = true;

    if (urlState.searchQuery !== currentState.searchQuery) {
      setSearchQuery(urlState.searchQuery);
    }
    if (urlState.statusFilter !== currentState.statusFilter) {
      setStatusFilter(urlState.statusFilter);
    }
    if (urlState.categoryFilter !== currentState.categoryFilter) {
      setCategoryFilter(urlState.categoryFilter);
    }
    if (urlState.sortBy !== currentState.sortBy) {
      setSortBy(urlState.sortBy);
    }

    lastSyncedState.current = { ...urlState };

    setTimeout(() => {
      isUpdatingFromUrl.current = false;
    }, 0);
  }, [getCurrentStoreState, setSearchQuery, setStatusFilter, setCategoryFilter, setSortBy]);

  useEffect(() => {
    const urlState = getUrlState();
    const currentState = getCurrentStoreState();
    const hasUrlParams = searchParams.toString().length > 0;

    if (hasUrlParams) {
      updateStateFromUrl(urlState);
    } else if (!areStatesEqual(currentState, {
      searchQuery: '',
      statusFilter: null,
      categoryFilter: null,
      sortBy: 'newest',
    })) {
      updateUrlFromState(currentState);
    } else {
      lastSyncedState.current = { ...currentState };
    }

    isInitializing.current = false;
  }, []);

  useEffect(() => {
    if (isInitializing.current || isUpdatingFromUrl.current) return;

    const currentState = getCurrentStoreState();
    updateUrlFromState(currentState);
  }, [searchQuery, statusFilter, categoryFilter, sortBy]);

  useEffect(() => {
    if (isInitializing.current) return;

    const handlePopState = () => {
      const urlState = getUrlState();
      updateStateFromUrl(urlState);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return null;
}
