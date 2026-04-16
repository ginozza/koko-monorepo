package http

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/livekit/protocol/auth"
	lkproto "github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go"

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

func (h *Handler) egressServiceClient() *lksdk.EgressClient {
	return lksdk.NewEgressClient(h.liveKitHTTPURL(), h.liveKitAPIKey, h.liveKitSecret)
}

func envFirst(keys ...string) string {
	for _, key := range keys {
		value := strings.TrimSpace(os.Getenv(key))
		if value != "" {
			return value
		}
	}
	return ""
}

func recordingS3Config() (endpoint, bucket, accessKey, secretKey, region string, forcePathStyle bool) {
	endpoint = envFirst("LIVE_RECORDING_S3_ENDPOINT", "BUNNY_STORAGE_ENDPOINT")
	bucket = envFirst("LIVE_RECORDING_S3_BUCKET", "BUNNY_STORAGE_ZONE")
	accessKey = envFirst("LIVE_RECORDING_S3_ACCESS_KEY", "BUNNY_STORAGE_ACCESS_KEY")
	secretKey = envFirst("LIVE_RECORDING_S3_SECRET_KEY", "BUNNY_STORAGE_SECRET_KEY")
	region = envFirst("LIVE_RECORDING_S3_REGION", "BUNNY_STORAGE_REGION")
	if region == "" {
		region = "us-east-1"
	}

	flag := strings.ToLower(envFirst("LIVE_RECORDING_S3_FORCE_PATH_STYLE", "BUNNY_STORAGE_FORCE_PATH_STYLE"))
	forcePathStyle = flag == "1" || flag == "true" || flag == "yes" || flag == "on"
	return
}

func recordingPlaybackBaseURL() string {
	return strings.TrimRight(envFirst("BUNNY_VIDEO_BASE_URL", "BUNNY_STREAM_BASE_URL"), "/")
}

func recordingAssetPath(roomID, recordingID string) string {
	roomID = strings.TrimSpace(roomID)
	recordingID = strings.TrimSpace(recordingID)
	if roomID == "" || recordingID == "" {
		return ""
	}
	return fmt.Sprintf("live/rooms/%s/%s.mp4", roomID, recordingID)
}

func recordingPlaybackURL(assetPath string) string {
	assetPath = strings.TrimSpace(assetPath)
	if assetPath == "" {
		return ""
	}
	baseURL := recordingPlaybackBaseURL()
	if baseURL == "" {
		return ""
	}
	return baseURL + "/" + strings.TrimLeft(assetPath, "/")
}

func (h *Handler) liveKitRoomRecordingEnabled() bool {
	if !h.liveKitEnabled() {
		return false
	}
	_, bucket, accessKey, secretKey, _, _ := recordingS3Config()
	return bucket != "" && accessKey != "" && secretKey != ""
}

func locationToAssetPath(location string) string {
	location = strings.TrimSpace(location)
	if location == "" {
		return ""
	}

	parsed, err := url.Parse(location)
	if err != nil {
		return strings.TrimLeft(location, "/")
	}
	if parsed.Scheme == "" {
		return strings.TrimLeft(location, "/")
	}

	trimmed := strings.Trim(parsed.Path, "/")
	if trimmed == "" {
		return ""
	}

	if parsed.Scheme == "s3" {
		parts := strings.Split(trimmed, "/")
		if len(parts) > 1 {
			return strings.Join(parts[1:], "/")
		}
	}

	return trimmed
}

func (h *Handler) liveKitStartRoomRecordingEgress(ctx context.Context, roomID, recordingID string) (egressID, assetPath, playbackURL string, err error) {
	endpoint, bucket, accessKey, secretKey, region, forcePathStyle := recordingS3Config()
	assetPath = recordingAssetPath(roomID, recordingID)
	if assetPath == "" {
		return "", "", "", fmt.Errorf("invalid recording path")
	}

	request := &lkproto.RoomCompositeEgressRequest{
		RoomName: roomID,
		Layout:   "speaker-dark",
		FileOutputs: []*lkproto.EncodedFileOutput{
			{
				FileType: lkproto.EncodedFileType_MP4,
				Filepath: assetPath,
				Output: &lkproto.EncodedFileOutput_S3{
					S3: &lkproto.S3Upload{
						AccessKey:      accessKey,
						Secret:         secretKey,
						Region:         region,
						Endpoint:       endpoint,
						Bucket:         bucket,
						ForcePathStyle: forcePathStyle,
					},
				},
			},
		},
	}

	info, err := h.egressServiceClient().StartRoomCompositeEgress(ctx, request)
	if err != nil {
		return "", "", "", err
	}

	return strings.TrimSpace(info.GetEgressId()), assetPath, recordingPlaybackURL(assetPath), nil
}

func (h *Handler) liveKitStopRoomRecordingEgress(ctx context.Context, egressID string) (*lkproto.EgressInfo, error) {
	egressID = strings.TrimSpace(egressID)
	if egressID == "" {
		return nil, fmt.Errorf("invalid egress id")
	}

	return h.egressServiceClient().StopEgress(ctx, &lkproto.StopEgressRequest{EgressId: egressID})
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
		if h.service.IsLiveRoomClosed(roomID) {
			continue
		}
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
	if h.service.IsLiveRoomClosed(roomID) {
		writeJSON(w, http.StatusGone, map[string]string{"error": "room closed"})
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
