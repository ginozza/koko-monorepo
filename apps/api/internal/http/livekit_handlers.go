package http

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	lksdk "github.com/livekit/server-sdk-go"
	"github.com/livekit/protocol/auth"
	lkproto "github.com/livekit/protocol/livekit"

	"bajonivel/api/internal/domain"
)

type liveKitParticipantMetadata struct {
	UserID         string      `json:"userId"`
	Name           string      `json:"name"`
	Username       string      `json:"username"`
	AvatarPreset   int         `json:"avatarPreset"`
	Role           domain.Role `json:"role"`
	VoiceRequested bool        `json:"voiceRequested"`
}

func boolPtr(value bool) *bool {
	return &value
}

var liveKitCatalogMetadata = map[string]struct {
	Title string
	Topic string
}{
	"so-live-mentoria": {
		Title: "Monitoria SO - Scheduler y concurrencia",
		Topic: "Round Robin, fairness y laboratorios de sistema",
	},
	"compilers-live-mentoria": {
		Title: "Monitoria Compiladores - Parsing",
		Topic: "LL/LR, tablas de parsing y errores sintacticos",
	},
	"ai-live-mentoria": {
		Title: "Monitoria IA - Modelos base",
		Topic: "Optimizacion, evaluacion y laboratorio guiado",
	},
}

func (h *Handler) liveKitEnabled() bool {
	return strings.TrimSpace(h.liveKitURL) != "" && strings.TrimSpace(h.liveKitAPIKey) != "" && strings.TrimSpace(h.liveKitSecret) != ""
}

func (h *Handler) liveKitHTTPURL() string {
	url := strings.TrimSpace(h.liveKitURL)
	if strings.HasPrefix(url, "wss://") {
		return "https://" + strings.TrimPrefix(url, "wss://")
	}
	if strings.HasPrefix(url, "ws://") {
		return "http://" + strings.TrimPrefix(url, "ws://")
	}
	return url
}

func (h *Handler) roomServiceClient() *lksdk.RoomServiceClient {
	return lksdk.NewRoomServiceClient(h.liveKitHTTPURL(), h.liveKitAPIKey, h.liveKitSecret)
}

func normalizeLiveKitRole(raw string) domain.Role {
	role := domain.Role(strings.ToLower(strings.TrimSpace(raw)))
	switch role {
	case domain.RoleAdmin, domain.RoleInstructor, domain.RoleUser:
		return role
	default:
		return domain.RoleUser
	}
}

func roomTitleFromID(roomID string) string {
	roomID = strings.TrimSpace(roomID)
	if roomID == "" {
		return "Monitoria en vivo"
	}
	if meta, ok := liveKitCatalogMetadata[roomID]; ok {
		return meta.Title
	}
	parts := strings.Split(roomID, "-")
	for idx := range parts {
		parts[idx] = strings.Title(strings.ToLower(parts[idx]))
	}
	return "Monitoria " + strings.Join(parts, " ")
}

func roomTopicFromID(roomID string) string {
	if meta, ok := liveKitCatalogMetadata[strings.TrimSpace(roomID)]; ok {
		return meta.Topic
	}
	return "Sesion tecnica en vivo"
}

func parseParticipantMetadata(raw string, participant *lkproto.ParticipantInfo) liveKitParticipantMetadata {
	result := liveKitParticipantMetadata{
		UserID:       strings.TrimSpace(participant.GetIdentity()),
		Name:         strings.TrimSpace(participant.GetName()),
		Username:     strings.TrimSpace(participant.GetIdentity()),
		AvatarPreset: 0,
		Role:         domain.RoleUser,
	}

	if result.Name == "" {
		result.Name = result.Username
	}

	if strings.TrimSpace(raw) == "" {
		return result
	}

	var decoded liveKitParticipantMetadata
	if err := json.Unmarshal([]byte(raw), &decoded); err != nil {
		return result
	}

	if strings.TrimSpace(decoded.UserID) != "" {
		result.UserID = strings.TrimSpace(decoded.UserID)
	}
	if strings.TrimSpace(decoded.Name) != "" {
		result.Name = strings.TrimSpace(decoded.Name)
	}
	if strings.TrimSpace(decoded.Username) != "" {
		result.Username = strings.TrimSpace(decoded.Username)
	}
	result.AvatarPreset = decoded.AvatarPreset
	result.Role = normalizeLiveKitRole(string(decoded.Role))
	result.VoiceRequested = decoded.VoiceRequested
	return result
}

func (h *Handler) listLiveKitRooms(ctx context.Context) ([]domain.LiveRoomCatalogEntry, error) {
	client := h.roomServiceClient()
	response, err := client.ListRooms(ctx, &lkproto.ListRoomsRequest{})
	if err != nil {
		return nil, err
	}

	activeByID := make(map[string]*lkproto.Room)
	roomIDs := make([]string, 0, len(response.Rooms)+len(liveKitCatalogMetadata))
	seen := make(map[string]bool)

	for roomID := range liveKitCatalogMetadata {
		roomIDs = append(roomIDs, roomID)
		seen[roomID] = true
	}

	for _, room := range response.Rooms {
		id := strings.TrimSpace(room.GetName())
		if id == "" {
			continue
		}
		activeByID[id] = room
		if !seen[id] {
			roomIDs = append(roomIDs, id)
			seen[id] = true
		}
	}

	sort.Strings(roomIDs)
	items := make([]domain.LiveRoomCatalogEntry, 0, len(roomIDs))
	now := time.Now()

	for _, roomID := range roomIDs {
		participantCount := 0
		participants := []domain.LiveRoomCatalogParticipant{}

		if active, ok := activeByID[roomID]; ok {
			participantCount = int(active.GetNumParticipants())
			if participantCount > 0 {
				listResp, listErr := client.ListParticipants(ctx, &lkproto.ListParticipantsRequest{Room: roomID})
				if listErr == nil {
					for idx, info := range listResp.Participants {
						if idx >= 5 {
							break
						}
						meta := parseParticipantMetadata(info.GetMetadata(), info)
						participants = append(participants, domain.LiveRoomCatalogParticipant{
							UserID:       meta.UserID,
							Name:         meta.Name,
							Username:     meta.Username,
							AvatarPreset: meta.AvatarPreset,
							Role:         meta.Role,
							LastSeenAt:   now,
						})
					}
				}
			}
		}

		items = append(items, domain.LiveRoomCatalogEntry{
			RoomID:           roomID,
			Title:            roomTitleFromID(roomID),
			Topic:            roomTopicFromID(roomID),
			ParticipantCount: participantCount,
			Participants:     participants,
			UpdatedAt:        now,
		})
	}

	return items, nil
}

func (h *Handler) LiveKitRoomToken(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	if !h.liveKitEnabled() {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "livekit is not configured"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	name := strings.TrimSpace(user.Name)
	if name == "" {
		name = strings.TrimSpace(user.Username)
	}
	if name == "" {
		name = strings.TrimSpace(user.Email)
	}
	if name == "" {
		name = user.ID
	}

	metaPayload := liveKitParticipantMetadata{
		UserID:         user.ID,
		Name:           name,
		Username:       strings.TrimSpace(user.Username),
		AvatarPreset:   user.AvatarPreset,
		Role:           normalizeLiveKitRole(string(user.Role)),
		VoiceRequested: false,
	}
	metaJSON, _ := json.Marshal(metaPayload)

	token := auth.NewAccessToken(h.liveKitAPIKey, h.liveKitSecret)
	token.SetIdentity(user.ID)
	token.SetName(name)
	token.SetMetadata(string(metaJSON))
	token.SetValidFor(90 * time.Minute)
	token.AddGrant(&auth.VideoGrant{
		RoomJoin:       true,
		Room:           roomID,
		CanPublish:     boolPtr(true),
		CanSubscribe:   boolPtr(true),
		CanPublishData: boolPtr(true),
	})

	jwt, err := token.ToJWT()
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": fmt.Sprintf("failed creating livekit token: %v", err)})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"token": jwt,
		"url":   h.liveKitURL,
	})
}
