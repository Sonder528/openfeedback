import { useEffect, useRef } from 'react';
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

  const getCurrentStoreState = (): FilterState => ({
    searchQuery,
    statusFilter,
    categoryFilter,
    sortBy,
  });

  const getUrlState = (): FilterState => {
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const sort = searchParams.get('sort');

    return {
      searchQuery: decodeURIComponent(search),
      statusFilter: status && isValidStatusValue(status) ? status : null,
      categoryFilter: category || null,
      sortBy: sort && isValidSortValue(sort) ? sort : 'newest',
    };
  };

  const updateUrlFromState = (state: FilterState) => {
    if (isUpdatingFromUrl.current) return;

    const params = new URLSearchParams();

    if (state.searchQuery) {
      params.set('search', encodeURIComponent(state.searchQuery));
    }
    if (state.statusFilter) {
      params.set('status', state.statusFilter);
    }
    if (state.categoryFilter) {
      params.set('category', state.categoryFilter);
    }
    if (state.sortBy && state.sortBy !== 'newest') {
      params.set('sort', state.sortBy);
    }

    const currentParamsString = searchParams.toString();
    const newParamsString = params.toString();

    if (currentParamsString !== newParamsString) {
      setSearchParams(params, { replace: true });
    }
  };

  const updateStateFromUrl = (urlState: FilterState) => {
    isUpdatingFromUrl.current = true;

    if (urlState.searchQuery !== searchQuery) {
      setSearchQuery(urlState.searchQuery);
    }
    if (urlState.statusFilter !== statusFilter) {
      setStatusFilter(urlState.statusFilter);
    }
    if (urlState.categoryFilter !== categoryFilter) {
      setCategoryFilter(urlState.categoryFilter);
    }
    if (urlState.sortBy !== sortBy) {
      setSortBy(urlState.sortBy);
    }

    setTimeout(() => {
      isUpdatingFromUrl.current = false;
    }, 0);
  };

  useEffect(() => {
    const urlState = getUrlState();
    const hasUrlParams = searchParams.toString().length > 0;

    if (hasUrlParams) {
      updateStateFromUrl(urlState);
    } else {
      const defaultState: FilterState = {
        searchQuery: '',
        statusFilter: null,
        categoryFilter: null,
        sortBy: 'newest',
      };
      updateUrlFromState(defaultState);
    }

    isInitializing.current = false;
  }, []);

  useEffect(() => {
    if (isInitializing.current) return;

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
