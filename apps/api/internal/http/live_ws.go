package http

import (
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/gorilla/websocket"
)

type liveClient struct {
	conn *websocket.Conn
	mu   sync.Mutex
}

func (c *liveClient) writeJSON(payload interface{}) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	_ = c.conn.SetWriteDeadline(time.Now().Add(8 * time.Second))
	return c.conn.WriteJSON(payload)
}

type liveHub struct {
	mu    sync.RWMutex
	rooms map[string]map[*liveClient]bool
}

func newLiveHub() *liveHub {
	return &liveHub{rooms: map[string]map[*liveClient]bool{}}
}

func (h *liveHub) register(roomID string, conn *websocket.Conn) *liveClient {
	h.mu.Lock()
	defer h.mu.Unlock()

	client := &liveClient{conn: conn}
	if _, ok := h.rooms[roomID]; !ok {
		h.rooms[roomID] = map[*liveClient]bool{}
	}
	h.rooms[roomID][client] = true
	return client
}

func (h *liveHub) remove(roomID string, client *liveClient) {
	h.mu.Lock()
	defer h.mu.Unlock()

	clients, ok := h.rooms[roomID]
	if !ok {
		return
	}
	delete(clients, client)
	if len(clients) == 0 {
		delete(h.rooms, roomID)
	}
}

func (h *liveHub) broadcast(roomID string, payload interface{}) {
	h.mu.RLock()
	clientsMap := h.rooms[roomID]
	clients := make([]*liveClient, 0, len(clientsMap))
	for client := range clientsMap {
		clients = append(clients, client)
	}
	h.mu.RUnlock()

	for _, client := range clients {
		if err := client.writeJSON(payload); err != nil {
			h.remove(roomID, client)
			_ = client.conn.Close()
		}
	}
}

type liveInboundEvent struct {
	Type           string `json:"type"`
	Body           string `json:"body,omitempty"`
	MicOn          *bool  `json:"micOn,omitempty"`
	CamOn          *bool  `json:"camOn,omitempty"`
	ShareOn        *bool  `json:"shareOn,omitempty"`
	VoiceRequested *bool  `json:"voiceRequested,omitempty"`
}

type liveOutboundEvent struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

func (h *Handler) LiveRoomWS(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	allowedOrigins := parseAllowedOrigins(h.allowedOrigin)
	upgrader := websocket.Upgrader{
		ReadBufferSize:  1024,
		WriteBufferSize: 1024,
		CheckOrigin: func(req *http.Request) bool {
			origin := strings.TrimSpace(req.Header.Get("Origin"))
			if origin == "" {
				return true
			}
			return isAllowedOrigin(origin, allowedOrigins)
		},
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	client := h.liveHub.register(roomID, conn)
	participants := h.service.UpsertLivePresence(roomID, user)
	snapshot := h.service.GetLiveRoomSnapshot(roomID)

	_ = client.writeJSON(liveOutboundEvent{Type: "snapshot", Payload: snapshot})
	h.liveHub.broadcast(roomID, liveOutboundEvent{Type: "participants_updated", Payload: participants})

	defer func() {
		participantsAfterLeave := h.service.RemoveLivePresence(roomID, user.ID)
		h.liveHub.remove(roomID, client)
		_ = conn.Close()
		h.liveHub.broadcast(roomID, liveOutboundEvent{Type: "participants_updated", Payload: participantsAfterLeave})
	}()

	_ = conn.SetReadDeadline(time.Now().Add(75 * time.Second))
	conn.SetPongHandler(func(_ string) error {
		_ = conn.SetReadDeadline(time.Now().Add(75 * time.Second))
		return nil
	})

	for {
		var inbound liveInboundEvent
		if err := conn.ReadJSON(&inbound); err != nil {
			return
		}

		switch strings.ToLower(strings.TrimSpace(inbound.Type)) {
		case "chat_message":
			msg, msgErr := h.service.AddLiveMessage(roomID, user, inbound.Body)
			if msgErr != nil {
				_ = client.writeJSON(liveOutboundEvent{Type: "error", Payload: map[string]string{"error": msgErr.Error()}})
				continue
			}
			h.liveHub.broadcast(roomID, liveOutboundEvent{Type: "message_created", Payload: msg})
		case "presence_ping":
			updated := h.service.UpsertLivePresence(roomID, user)
			h.liveHub.broadcast(roomID, liveOutboundEvent{Type: "participants_updated", Payload: updated})
		case "media_state":
			if inbound.MicOn == nil || inbound.CamOn == nil || inbound.ShareOn == nil {
				_ = client.writeJSON(liveOutboundEvent{Type: "error", Payload: map[string]string{"error": "missing media state payload"}})
				continue
			}
			updated := h.service.UpdateLiveMediaState(roomID, user, *inbound.MicOn, *inbound.CamOn, *inbound.ShareOn)
			h.liveHub.broadcast(roomID, liveOutboundEvent{Type: "participants_updated", Payload: updated})
		case "voice_request":
			if inbound.VoiceRequested == nil {
				_ = client.writeJSON(liveOutboundEvent{Type: "error", Payload: map[string]string{"error": "missing voice request payload"}})
				continue
			}
			updated := h.service.UpdateLiveVoiceRequest(roomID, user, *inbound.VoiceRequested)
			h.liveHub.broadcast(roomID, liveOutboundEvent{Type: "participants_updated", Payload: updated})
		default:
			_ = client.writeJSON(liveOutboundEvent{Type: "error", Payload: map[string]string{"error": "unsupported event type"}})
		}
	}
}
