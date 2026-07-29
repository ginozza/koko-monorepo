package ai

import (
	"sync"
	"time"
)

type sessionEntry struct {
	Session  *Session
	LastUsed time.Time
}

// SessionStore is an in-memory store with TTL-based eviction.
type SessionStore struct {
	mu    sync.RWMutex
	items map[string]*sessionEntry
	ttl   time.Duration
}

// NewSessionStore creates a session store that evicts entries after ttl.
func NewSessionStore(ttl time.Duration) *SessionStore {
	s := &SessionStore{
		items: make(map[string]*sessionEntry),
		ttl:   ttl,
	}
	go s.reapLoop(5 * time.Minute)
	return s
}

// Get returns the session for a user, or nil if absent/expired.
func (s *SessionStore) Get(userID string) *Session {
	s.mu.RLock()
	entry, ok := s.items[userID]
	s.mu.RUnlock()
	if !ok {
		return nil
	}
	if time.Since(entry.LastUsed) > s.ttl {
		s.Delete(userID)
		return nil
	}
	entry.LastUsed = time.Now()
	return entry.Session
}

// Set stores a session for a user.
func (s *SessionStore) Set(userID string, ses *Session) {
	s.mu.Lock()
	s.items[userID] = &sessionEntry{Session: ses, LastUsed: time.Now()}
	s.mu.Unlock()
}

// Delete removes a session.
func (s *SessionStore) Delete(userID string) {
	s.mu.Lock()
	delete(s.items, userID)
	s.mu.Unlock()
}

func (s *SessionStore) reapLoop(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for range ticker.C {
		s.reap()
	}
}

func (s *SessionStore) reap() {
	cutoff := time.Now().Add(-s.ttl)
	s.mu.Lock()
	for id, entry := range s.items {
		if entry.LastUsed.Before(cutoff) {
			delete(s.items, id)
		}
	}
	s.mu.Unlock()
}
