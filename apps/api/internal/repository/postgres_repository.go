package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
	"golang.org/x/crypto/bcrypt"
	"koko/api/internal/domain"
)

type PostgresRepository struct {
	db    *sql.DB
	redis *redis.Client
}

func NewPostgresRepository(db *sql.DB, redisAddr, redisPassword string) *PostgresRepository {
	rdb := redis.NewClient(&redis.Options{
		Addr:         redisAddr,
		Password:     redisPassword,
		PoolSize:     10,
		MinIdleConns: 5,
		DialTimeout:  5 * time.Second,
		ReadTimeout:  3 * time.Second,
		WriteTimeout: 3 * time.Second,
	})
	return &PostgresRepository{
		db:    db,
		redis: rdb,
	}
}

// --- User Management ---

func (r *PostgresRepository) GetUser(id string) (domain.User, bool) {
	row := r.db.QueryRow(`
		SELECT u.id, u.name, u.username, u.university, u.bio, u.links, u.email, u.avatar_preset, u.password_hash, u.role, COALESCE(s.plan, ''), u.is_active, u.monitor_course_ids, u.hours_taught, u.global_xp, u.domain_xp, u.skills, u.level, u.streak, u.achievements, u.unlocked_items, u.equipped_frame, u.equipped_badge, u.equipped_badges, u.equipped_icon, u.mentoring_sessions_used, s.plan_expires_at, s.trial_sandbox_completed
		FROM users u LEFT JOIN user_subscriptions s ON u.id = s.user_id WHERE u.id = $1`, id)
	return r.scanUser(row)
}

func (r *PostgresRepository) GetUserByEmail(email string) (domain.User, bool) {
	row := r.db.QueryRow(`
		SELECT u.id, u.name, u.username, u.university, u.bio, u.links, u.email, u.avatar_preset, u.password_hash, u.role, COALESCE(s.plan, ''), u.is_active, u.monitor_course_ids, u.hours_taught, u.global_xp, u.domain_xp, u.skills, u.level, u.streak, u.achievements, u.unlocked_items, u.equipped_frame, u.equipped_badge, u.equipped_badges, u.equipped_icon, u.mentoring_sessions_used, s.plan_expires_at, s.trial_sandbox_completed
		FROM users u LEFT JOIN user_subscriptions s ON u.id = s.user_id WHERE u.email = $1`, email)
	return r.scanUser(row)
}

func (r *PostgresRepository) GetUserByUsername(username string) (domain.User, bool) {
	row := r.db.QueryRow(`
		SELECT u.id, u.name, u.username, u.university, u.bio, u.links, u.email, u.avatar_preset, u.password_hash, u.role, COALESCE(s.plan, ''), u.is_active, u.monitor_course_ids, u.hours_taught, u.global_xp, u.domain_xp, u.skills, u.level, u.streak, u.achievements, u.unlocked_items, u.equipped_frame, u.equipped_badge, u.equipped_badges, u.equipped_icon, u.mentoring_sessions_used, s.plan_expires_at, s.trial_sandbox_completed
		FROM users u LEFT JOIN user_subscriptions s ON u.id = s.user_id WHERE u.username = $1`, username)
	return r.scanUser(row)
}

func (r *PostgresRepository) scanUser(row *sql.Row) (domain.User, bool) {
	var u domain.User
	var domainXP, skillsXP, links, monitorCourseIDs, achievements, unlockedItems, equippedBadges []byte
	var planExpiresAt sql.NullTime
	var trialSandboxCompleted sql.NullBool
	err := row.Scan(
		&u.ID, &u.Name, &u.Username, &u.University, &u.Bio, &links, &u.Email, &u.AvatarPreset, &u.Password, &u.Role, &u.Plan, &u.IsActive, &monitorCourseIDs, &u.HoursTaught, &u.GlobalXP, &domainXP, &skillsXP, &u.Level, &u.Streak, &achievements, &unlockedItems, &u.EquippedFrame, &u.EquippedBadge, &equippedBadges, &u.EquippedIcon, &u.MentoringSessionsUsed, &planExpiresAt, &trialSandboxCompleted,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return u, false
		}
		return u, false
	}
	if planExpiresAt.Valid {
		u.PlanExpiresAt = &planExpiresAt.Time
	}
	if trialSandboxCompleted.Valid {
		u.TrialSandboxCompleted = trialSandboxCompleted.Bool
	}
	json.Unmarshal(domainXP, &u.DomainXP)
	json.Unmarshal(links, &u.Links)
	json.Unmarshal(monitorCourseIDs, &u.MonitorCourseIDs)
	json.Unmarshal(achievements, &u.Achievements)
	json.Unmarshal(unlockedItems, &u.UnlockedItems)
	json.Unmarshal(equippedBadges, &u.EquippedBadges)
	json.Unmarshal(skillsXP, &u.Skills)
	return u, true
}

func (r *PostgresRepository) SaveUser(u domain.User) {
	domainXP, _ := json.Marshal(u.DomainXP)
	links, _ := json.Marshal(u.Links)
	skillsXP, _ := json.Marshal(u.Skills)
	monitorCourseIDs, _ := json.Marshal(u.MonitorCourseIDs)
	achievements, _ := json.Marshal(u.Achievements)
	unlockedItems, _ := json.Marshal(u.UnlockedItems)
	equippedBadges, _ := json.Marshal(u.EquippedBadges)

	tx, err := r.db.Begin()
	if err != nil {
		fmt.Printf("Error starting transaction: %v\n", err)
		return
	}
	defer tx.Rollback()

	_, err = tx.Exec(`
		INSERT INTO users (id, name, username, university, bio, links, email, avatar_preset, password_hash, role, is_active, monitor_course_ids, hours_taught, global_xp, domain_xp, skills, level, streak, achievements, unlocked_items, equipped_frame, equipped_badge, equipped_badges, equipped_icon, mentoring_sessions_used, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, NOW())
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name, username = EXCLUDED.username, university = EXCLUDED.university, bio = EXCLUDED.bio, links = EXCLUDED.links, email = EXCLUDED.email, avatar_preset = EXCLUDED.avatar_preset, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, is_active = EXCLUDED.is_active, monitor_course_ids = EXCLUDED.monitor_course_ids, hours_taught = EXCLUDED.hours_taught, global_xp = EXCLUDED.global_xp, domain_xp = EXCLUDED.domain_xp, skills = EXCLUDED.skills, level = EXCLUDED.level, streak = EXCLUDED.streak, achievements = EXCLUDED.achievements, unlocked_items = EXCLUDED.unlocked_items, equipped_frame = EXCLUDED.equipped_frame, equipped_badge = EXCLUDED.equipped_badge, equipped_badges = EXCLUDED.equipped_badges, equipped_icon = EXCLUDED.equipped_icon, mentoring_sessions_used = EXCLUDED.mentoring_sessions_used, updated_at = NOW()`,
		u.ID, u.Name, u.Username, u.University, u.Bio, links, u.Email, u.AvatarPreset, u.Password, u.Role, u.IsActive, monitorCourseIDs, u.HoursTaught, u.GlobalXP, domainXP, skillsXP, u.Level, u.Streak, achievements, unlockedItems, u.EquippedFrame, u.EquippedBadge, equippedBadges, u.EquippedIcon, u.MentoringSessionsUsed,
	)
	if err != nil {
		fmt.Printf("Error saving user: %v\n", err)
		return
	}

	// Subscriptions are only for regular users. Admin/instructor accounts skip.
	if u.Plan != "" && u.Role != domain.RoleAdmin && u.Role != domain.RoleInstructor {
		_, err = tx.Exec(`
			INSERT INTO user_subscriptions (user_id, plan, plan_expires_at, trial_sandbox_completed, updated_at)
			VALUES ($1, $2, $3, $4, NOW())
			ON CONFLICT (user_id) DO UPDATE SET
				plan = EXCLUDED.plan,
				plan_expires_at = EXCLUDED.plan_expires_at,
				trial_sandbox_completed = EXCLUDED.trial_sandbox_completed,
				updated_at = NOW()`,
			u.ID, u.Plan, u.PlanExpiresAt, u.TrialSandboxCompleted,
		)
	} else {
		_, err = tx.Exec(`DELETE FROM user_subscriptions WHERE user_id = $1`, u.ID)
	}
	if err != nil {
		fmt.Printf("Error saving user subscription: %v\n", err)
		return
	}

	if err := tx.Commit(); err != nil {
		fmt.Printf("Error committing transaction: %v\n", err)
	}
}

func (r *PostgresRepository) SetUserPassword(userID, hashedPassword string) bool {
	res, err := r.db.Exec(`UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`, hashedPassword, userID)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) ListUsers() []domain.User {
	rows, err := r.db.Query(`SELECT u.id, u.name, u.username, u.university, u.bio, u.links, u.email, u.avatar_preset, u.role, COALESCE(s.plan, ''), u.is_active, u.monitor_course_ids, u.hours_taught, u.global_xp, u.domain_xp, u.skills, u.level, u.streak, u.achievements, u.unlocked_items, u.equipped_frame, u.equipped_badge, u.equipped_badges, u.equipped_icon, u.mentoring_sessions_used, s.plan_expires_at, s.trial_sandbox_completed FROM users u LEFT JOIN user_subscriptions s ON u.id = s.user_id`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var users []domain.User
	for rows.Next() {
		var u domain.User
		var domainXP, skillsXP, links, monitorCourseIDs, achievements, unlockedItems, equippedBadges []byte
		var planExpiresAt sql.NullTime
		var trialSandboxCompleted sql.NullBool
		rows.Scan(&u.ID, &u.Name, &u.Username, &u.University, &u.Bio, &links, &u.Email, &u.AvatarPreset, &u.Role, &u.Plan, &u.IsActive, &monitorCourseIDs, &u.HoursTaught, &u.GlobalXP, &domainXP, &skillsXP, &u.Level, &u.Streak, &achievements, &unlockedItems, &u.EquippedFrame, &u.EquippedBadge, &equippedBadges, &u.EquippedIcon, &u.MentoringSessionsUsed, &planExpiresAt, &trialSandboxCompleted)
		if planExpiresAt.Valid {
			u.PlanExpiresAt = &planExpiresAt.Time
		}
		if trialSandboxCompleted.Valid {
			u.TrialSandboxCompleted = trialSandboxCompleted.Bool
		}
		json.Unmarshal(domainXP, &u.DomainXP)
		json.Unmarshal(links, &u.Links)
		json.Unmarshal(skillsXP, &u.Skills)
		json.Unmarshal(monitorCourseIDs, &u.MonitorCourseIDs)
		json.Unmarshal(achievements, &u.Achievements)
		json.Unmarshal(unlockedItems, &u.UnlockedItems)
		json.Unmarshal(equippedBadges, &u.EquippedBadges)
		users = append(users, u)
	}
	return users
}

func (r *PostgresRepository) Authenticate(email, password string) (domain.User, bool) {
	user, ok := r.GetUserByEmail(email)
	if !ok {
		return user, false
	}
	err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(password))
	return user, err == nil
}

func (r *PostgresRepository) SetUserActive(id string, active bool) (domain.User, bool) {
	_, err := r.db.Exec(`UPDATE users SET is_active = $1 WHERE id = $2`, active, id)
	if err != nil {
		return domain.User{}, false
	}
	u, ok := r.GetUser(id)
	return u, ok
}

func (r *PostgresRepository) AddUserXP(userID string, amount int) error {
	_, err := r.db.Exec(`UPDATE users SET global_xp = global_xp + $1, updated_at = NOW() WHERE id = $2`, amount, userID)
	return err
}

func (r *PostgresRepository) SetNXWithTTL(key string, value string, ttl time.Duration) bool {
	ok, err := r.redis.SetNX(context.Background(), key, value, ttl).Result()
	return ok && err == nil
}

func (r *PostgresRepository) ListRankings(limit int) []domain.RankingEntry {
	if limit <= 0 {
		limit = 20
	}
	rows, err := r.db.Query(`
		SELECT u.id, u.name, u.username, u.avatar_preset, u.level, u.streak, u.global_xp, u.equipped_badge
		FROM users u
		WHERE u.is_active = true
		ORDER BY u.global_xp DESC, u.level DESC, u.streak DESC, u.username ASC
		LIMIT $1`, limit)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var entries []domain.RankingEntry
	rank := 1
	for rows.Next() {
		var e domain.RankingEntry
		err := rows.Scan(&e.UserID, &e.Name, &e.Username, &e.AvatarPreset, &e.Level, &e.Streak, &e.GlobalXP, &e.Badge)
		if err != nil {
			continue
		}
		e.Rank = rank
		rank++
		entries = append(entries, e)
	}
	return entries
}

// --- Auth & Security (Redis Based) ---

func (r *PostgresRepository) SavePasswordResetToken(token string, userID string, duration time.Duration) {
	r.redis.Set(context.Background(), "reset_token:"+token, userID, duration)
}

const rateLimitScript = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])

local current = redis.call('INCR', key)
if current == 1 then
    redis.call('EXPIRE', key, window)
end
local ttl = redis.call('TTL', key)
if ttl < 0 then ttl = window end

if current > limit then
    return {0, ttl}
end
return {1, ttl}
`

func (r *PostgresRepository) CheckRateLimit(key string, limit int, window time.Duration) (bool, time.Duration, error) {
	ctx := context.Background()
	k := "rl:" + key

	result, err := r.redis.Eval(ctx, rateLimitScript, []string{k}, limit, int(window.Seconds())).Result()
	if err != nil {
		return false, 0, err // Fail closed — return error so middleware can respond 503
	}
	arr, ok := result.([]interface{})
	if !ok || len(arr) < 2 {
		return false, 0, fmt.Errorf("unexpected rate limit result type: %T", result)
	}

	allowed, _ := arr[0].(int64)
	ttl, _ := arr[1].(int64)

	if allowed == 0 {
		if ttl < 0 {
			ttl = int64(window.Seconds())
		}
		return false, time.Duration(ttl) * time.Second, nil
	}
	return true, 0, nil
}

func (r *PostgresRepository) BlacklistToken(tokenID string, duration time.Duration) {
	r.redis.Set(context.Background(), "bl_token:"+tokenID, "1", duration)
}

func (r *PostgresRepository) IsTokenBlacklisted(tokenID string) bool {
	ctx := context.Background()
	exists, _ := r.redis.Exists(ctx, "bl_token:"+tokenID).Result()
	return exists > 0
}

func (r *PostgresRepository) RecordPasswordChanged(userID string) {
	r.redis.Set(context.Background(), "pwd_changed:"+userID, time.Now().Unix(), 365*24*time.Hour)
}

func (r *PostgresRepository) GetPasswordChangedUnix(userID string) int64 {
	val, err := r.redis.Get(context.Background(), "pwd_changed:"+userID).Int64()
	if err != nil {
		return 0
	}
	return val
}

func (r *PostgresRepository) ConsumePasswordResetToken(token string) (string, bool) {
	ctx := context.Background()
	key := "reset_token:" + token
	userID, err := r.redis.Get(ctx, key).Result()
	if err != nil {
		return "", false
	}
	r.redis.Del(ctx, key)
	return userID, true
}

const execLimitScript = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local maxEvents = tonumber(ARGV[2])
local cutoff = tonumber(ARGV[3])
local expireSec = tonumber(ARGV[4])

redis.call('LPUSH', key, now)
redis.call('LTRIM', key, 0, maxEvents - 1)
redis.call('EXPIRE', key, expireSec)

local attempts = redis.call('LRANGE', key, 0, -1)
local count = 0
local oldest = now
for _, ts in ipairs(attempts) do
    if tonumber(ts) > cutoff then
        count = count + 1
        oldest = tonumber(ts)
    end
end

return {count, oldest}
`

func (r *PostgresRepository) RegisterExecutionAttempt(userID string, now time.Time, window time.Duration, maxEvents int) (bool, time.Duration, int) {
	ctx := context.Background()
	key := "exec_limit:" + userID

	nowUnix := now.Unix()
	cutoff := now.Add(-window).Unix()

	result, err := r.redis.Eval(ctx, execLimitScript, []string{key}, nowUnix, maxEvents, cutoff, int(window.Seconds())).Result()
	if err != nil {
		return false, window, 0 // Fail closed — deny execution when Redis is unavailable
	}
	arr, ok := result.([]interface{})
	if !ok || len(arr) < 2 {
		return true, 0, maxEvents
	}

	count, _ := arr[0].(int64)
	oldest, _ := arr[1].(int64)

	events := int(count)
	if events > maxEvents {
		retryAfter := window - now.Sub(time.Unix(oldest, 0))
		return false, retryAfter, 0
	}

	return true, 0, maxEvents - events
}

func (r *PostgresRepository) ConsumeExecutionCredit(userID string, maxCredits, refillAmount int, refillEvery time.Duration) (domain.User, bool, bool) {
	// Try atomic decrement first (TOCTOU safe)
	res, err := r.db.Exec(`UPDATE users SET execution_credits = execution_credits - 1, updated_at = NOW() WHERE id = $1 AND execution_credits > 0`, userID)
	if err != nil {
		return domain.User{}, false, false
	}
	rows, _ := res.RowsAffected()
	if rows == 0 {
		// No credits available — try refill (read-modify-write is acceptable since this is a cold path)
		return r.refillExecutionCredits(userID, maxCredits, refillAmount, refillEvery)
	}
	u, ok := r.GetUser(userID)
	if !ok {
		return domain.User{}, false, false
	}
	return u, true, true
}

func (r *PostgresRepository) refillExecutionCredits(userID string, maxCredits, refillAmount int, refillEvery time.Duration) (domain.User, bool, bool) {
	u, ok := r.GetUser(userID)
	if !ok {
		return u, false, false
	}

	now := time.Now()
	if u.ExecutionCreditsAt.IsZero() {
		u.ExecutionCreditsAt = now
		u.ExecutionCredits = maxCredits
	} else {
		elapsed := now.Sub(u.ExecutionCreditsAt)
		if elapsed >= refillEvery {
			refills := int(elapsed / refillEvery)
			u.ExecutionCredits += refills * refillAmount
			if u.ExecutionCredits > maxCredits {
				u.ExecutionCredits = maxCredits
			}
			u.ExecutionCreditsAt = u.ExecutionCreditsAt.Add(time.Duration(refills) * refillEvery)
		}
	}

	if u.ExecutionCredits <= 0 {
		r.SaveUser(u)
		return u, true, false
	}

	// Try atomic decrement again after refill
	res, err := r.db.Exec(`UPDATE users SET execution_credits = execution_credits - 1, updated_at = NOW() WHERE id = $1 AND execution_credits > 0`, userID)
	if err != nil {
		r.SaveUser(u)
		return u, true, false
	}
	rows, _ := res.RowsAffected()
	if rows == 0 {
		r.SaveUser(u)
		return u, true, false
	}

	u, ok = r.GetUser(userID)
	if !ok {
		return domain.User{}, false, false
	}
	return u, true, true
}

// --- Community ---

func (r *PostgresRepository) ListPosts(includeHidden bool, search string) []domain.CommunityPost {
	query := `SELECT id, author_id, author_name, category, title, body, hidden, created_at FROM community_posts`
	var conditions []string
	var args []interface{}
	paramIdx := 0

	if !includeHidden {
		paramIdx++
		conditions = append(conditions, fmt.Sprintf("hidden = $%d", paramIdx))
		args = append(args, false)
	}

	if search != "" {
		paramIdx++
		pattern := "%" + search + "%"
		conditions = append(conditions, fmt.Sprintf("(title ILIKE $%d OR body ILIKE $%d)", paramIdx, paramIdx))
		args = append(args, pattern)
	}

	if len(conditions) > 0 {
		query += " WHERE " + strings.Join(conditions, " AND ")
	}
	query += " ORDER BY created_at DESC"

	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var posts []domain.CommunityPost
	for rows.Next() {
		var p domain.CommunityPost
		rows.Scan(&p.ID, &p.AuthorID, &p.Author, &p.Category, &p.Title, &p.Body, &p.Hidden, &p.CreatedAt)
		posts = append(posts, p)
	}
	return posts
}

func (r *PostgresRepository) GetPost(id string) (domain.CommunityPost, bool) {
	row := r.db.QueryRow(`SELECT id, author_id, author_name, category, title, body, hidden, created_at FROM community_posts WHERE id = $1`, id)
	var p domain.CommunityPost
	err := row.Scan(&p.ID, &p.AuthorID, &p.Author, &p.Category, &p.Title, &p.Body, &p.Hidden, &p.CreatedAt)
	if err != nil {
		return p, false
	}
	return p, true
}

func (r *PostgresRepository) AddPost(p domain.CommunityPost) domain.CommunityPost {
	_, err := r.db.Exec(`
		INSERT INTO community_posts (id, author_id, author_name, category, title, body, hidden, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		ON CONFLICT (id) DO UPDATE SET
			author_name = EXCLUDED.author_name, category = EXCLUDED.category, title = EXCLUDED.title, body = EXCLUDED.body, hidden = EXCLUDED.hidden`,
		p.ID, p.AuthorID, p.Author, p.Category, p.Title, p.Body, p.Hidden, p.CreatedAt,
	)
	if err != nil {
		fmt.Printf("Error adding post: %v\n", err)
	}
	return p
}

func (r *PostgresRepository) HidePost(id string) bool {
	res, err := r.db.Exec(`UPDATE community_posts SET hidden = true WHERE id = $1`, id)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) ListPostReplies(postID string) []domain.CommunityReply {
	rows, err := r.db.Query(`SELECT id, post_id, author_id, author_name, author_avatar_preset, body, verified_by_monitor, verified_by, verified_at, created_at FROM community_replies WHERE post_id = $1 ORDER BY created_at ASC`, postID)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var replies []domain.CommunityReply
	for rows.Next() {
		var p domain.CommunityReply
		var verifiedAt sql.NullTime
		rows.Scan(&p.ID, &p.PostID, &p.AuthorID, &p.Author, &p.AuthorAvatarPreset, &p.Body, &p.VerifiedByMonitor, &p.VerifiedBy, &verifiedAt, &p.CreatedAt)
		if verifiedAt.Valid {
			p.VerifiedAt = &verifiedAt.Time
		}
		replies = append(replies, p)
	}
	return replies
}
func (r *PostgresRepository) GetXPConfig() domain.XPConfig {
	val, err := r.redis.Get(context.Background(), "config:xp").Bytes()
	if err == nil {
		var cfg domain.XPConfig
		if json.Unmarshal(val, &cfg) == nil {
			return cfg
		}
	}
	return domain.XPConfig{
		Exercise: 5,
		Exam:     100,
		Project:  500,
		Lab:      50,
	}
}

func (r *PostgresRepository) ResolvePathDomainByContent(contentID string) string {
	var domain string
	err := r.db.QueryRow(`
		SELECT lp.domain FROM content_items ci
		JOIN lessons l ON ci.lesson_id = l.id
		JOIN modules m ON l.module_id = m.id
		LEFT JOIN learning_paths lp ON m.learning_path_id = lp.id
		WHERE ci.id = $1`, contentID).Scan(&domain)
	if err != nil || domain == "" {
		return "compilers"
	}
	return domain
}
func (r *PostgresRepository) AddPostReply(reply domain.CommunityReply) (domain.CommunityReply, bool) {
	_, err := r.db.Exec(`
		INSERT INTO community_replies (id, post_id, author_id, author_name, author_avatar_preset, body, verified_by_monitor, verified_by, verified_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		reply.ID, reply.PostID, reply.AuthorID, reply.Author, reply.AuthorAvatarPreset, reply.Body, reply.VerifiedByMonitor, reply.VerifiedBy, reply.VerifiedAt, reply.CreatedAt,
	)
	if err != nil {
		return reply, false
	}
	return reply, true
}

func (r *PostgresRepository) GetReply(id string) (domain.CommunityReply, bool) {
	row := r.db.QueryRow(`SELECT id, post_id, author_id, author_name, author_avatar_preset, body, verified_by_monitor, verified_by, verified_at, created_at FROM community_replies WHERE id = $1`, id)
	var rep domain.CommunityReply
	err := row.Scan(&rep.ID, &rep.PostID, &rep.AuthorID, &rep.Author, &rep.AuthorAvatarPreset, &rep.Body, &rep.VerifiedByMonitor, &rep.VerifiedBy, &rep.VerifiedAt, &rep.CreatedAt)
	if err != nil {
		return rep, false
	}
	return rep, true
}

func (r *PostgresRepository) UpdatePostReply(reply domain.CommunityReply) bool {
	res, err := r.db.Exec(`
		UPDATE community_replies SET
			author_name = $1, author_avatar_preset = $2, body = $3, verified_by_monitor = $4, verified_by = $5, verified_at = $6
		WHERE id = $7`,
		reply.Author, reply.AuthorAvatarPreset, reply.Body, reply.VerifiedByMonitor, reply.VerifiedBy, reply.VerifiedAt, reply.ID,
	)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) AddPostReport(report domain.CommunityReport) (domain.CommunityReport, bool) {
	_, err := r.db.Exec(`
		INSERT INTO community_reports (id, post_id, reply_id, reporter_id, reporter_name, reason, status, reviewed_by, reviewed_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		report.ID, report.PostID, report.ReplyID, report.ReporterID, report.Reporter, report.Reason, report.Status, report.ReviewedBy, report.ReviewedAt, report.CreatedAt,
	)
	if err != nil {
		return report, false
	}
	return report, true
}

func (r *PostgresRepository) ListPostReports(status string) []domain.CommunityReport {
	query := `SELECT id, post_id, reply_id, reporter_id, reporter_name, reason, status, reviewed_by, reviewed_at, created_at FROM community_reports`
	if status != "" && status != "all" {
		query += ` WHERE status = $1`
	}
	query += ` ORDER BY created_at DESC`

	var rows *sql.Rows
	var err error
	if status != "" && status != "all" {
		rows, err = r.db.Query(query, status)
	} else {
		rows, err = r.db.Query(query)
	}
	if err != nil {
		return nil
	}
	defer rows.Close()

	var reports []domain.CommunityReport
	for rows.Next() {
		var p domain.CommunityReport
		var reviewedAt sql.NullTime
		rows.Scan(&p.ID, &p.PostID, &p.ReplyID, &p.ReporterID, &p.Reporter, &p.Reason, &p.Status, &p.ReviewedBy, &reviewedAt, &p.CreatedAt)
		if reviewedAt.Valid {
			p.ReviewedAt = &reviewedAt.Time
		}
		reports = append(reports, p)
	}
	return reports
}

func (r *PostgresRepository) GetPostReport(id string) (domain.CommunityReport, bool) {
	row := r.db.QueryRow(`SELECT id, post_id, reply_id, reporter_id, reporter_name, reason, status, reviewed_by, reviewed_at, created_at FROM community_reports WHERE id = $1`, id)
	var p domain.CommunityReport
	var reviewedAt sql.NullTime
	err := row.Scan(&p.ID, &p.PostID, &p.ReplyID, &p.ReporterID, &p.Reporter, &p.Reason, &p.Status, &p.ReviewedBy, &reviewedAt, &p.CreatedAt)
	if err != nil {
		return p, false
	}
	if reviewedAt.Valid {
		p.ReviewedAt = &reviewedAt.Time
	}
	return p, true
}

func (r *PostgresRepository) UpdatePostReport(report domain.CommunityReport) bool {
	res, err := r.db.Exec(`
		UPDATE community_reports SET
			status = $1, reviewed_by = $2, reviewed_at = $3
		WHERE id = $4`,
		report.Status, report.ReviewedBy, report.ReviewedAt, report.ID,
	)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

// --- Mentoring ---

func (r *PostgresRepository) ListSessions(courseID, status string) []domain.MentoringSession {
	query := `SELECT id, monitor_id, monitor_name, monitor_username, course_id, course_ids, title, description, platform, session_url, recording_url, scheduled_at, duration_minutes, status, max_attendees, current_attendees, created_at, updated_at FROM mentoring_sessions`
	var args []interface{}
	whereCount := 0

	if courseID != "" {
		query += ` WHERE (course_id = $1 OR course_ids @> $2)`
		jsonCourseID, _ := json.Marshal([]string{courseID})
		args = append(args, courseID, string(jsonCourseID))
		whereCount++
	}

	if status != "" && status != "all" {
		if whereCount > 0 {
			query += ` AND status = $` + fmt.Sprintf("%d", whereCount+2)
		} else {
			query += ` WHERE status = $1`
		}
		args = append(args, status)
	}

	query += ` ORDER BY scheduled_at ASC`

	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var sessions []domain.MentoringSession
	for rows.Next() {
		var s domain.MentoringSession
		var courseIDs []byte
		rows.Scan(&s.ID, &s.MonitorID, &s.MonitorName, &s.MonitorUsername, &s.CourseID, &courseIDs, &s.Title, &s.Description, &s.Platform, &s.SessionURL, &s.RecordingURL, &s.ScheduledAt, &s.DurationMinutes, &s.Status, &s.MaxAttendees, &s.CurrentAttendees, &s.CreatedAt, &s.UpdatedAt)
		json.Unmarshal(courseIDs, &s.CourseIDs)
		sessions = append(sessions, s)
	}
	return sessions
}

func (r *PostgresRepository) GetSession(id string) (domain.MentoringSession, bool) {
	row := r.db.QueryRow(`SELECT id, monitor_id, monitor_name, monitor_username, course_id, course_ids, title, description, platform, session_url, recording_url, scheduled_at, duration_minutes, status, max_attendees, current_attendees, created_at, updated_at FROM mentoring_sessions WHERE id = $1`, id)
	var s domain.MentoringSession
	var courseIDs []byte
	err := row.Scan(&s.ID, &s.MonitorID, &s.MonitorName, &s.MonitorUsername, &s.CourseID, &courseIDs, &s.Title, &s.Description, &s.Platform, &s.SessionURL, &s.RecordingURL, &s.ScheduledAt, &s.DurationMinutes, &s.Status, &s.MaxAttendees, &s.CurrentAttendees, &s.CreatedAt, &s.UpdatedAt)
	if err != nil {
		return s, false
	}
	json.Unmarshal(courseIDs, &s.CourseIDs)
	return s, true
}

func (r *PostgresRepository) UpsertSession(s domain.MentoringSession) {
	courseIDs, _ := json.Marshal(s.CourseIDs)
	_, err := r.db.Exec(`
		INSERT INTO mentoring_sessions (id, monitor_id, monitor_name, monitor_username, course_id, course_ids, title, description, platform, session_url, recording_url, scheduled_at, duration_minutes, status, max_attendees, current_attendees, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE SET
			monitor_name = EXCLUDED.monitor_name, monitor_username = EXCLUDED.monitor_username, course_id = EXCLUDED.course_id, course_ids = EXCLUDED.course_ids, title = EXCLUDED.title, description = EXCLUDED.description, platform = EXCLUDED.platform, session_url = EXCLUDED.session_url, recording_url = EXCLUDED.recording_url, scheduled_at = EXCLUDED.scheduled_at, duration_minutes = EXCLUDED.duration_minutes, status = EXCLUDED.status, max_attendees = EXCLUDED.max_attendees, updated_at = NOW()`,
		s.ID, s.MonitorID, s.MonitorName, s.MonitorUsername, s.CourseID, courseIDs, s.Title, s.Description, s.Platform, s.SessionURL, s.RecordingURL, s.ScheduledAt, s.DurationMinutes, s.Status, s.MaxAttendees, s.CurrentAttendees,
	)
	if err != nil {
		fmt.Printf("Error upserting session: %v\n", err)
	}
}

func (r *PostgresRepository) DeleteSession(id string) bool {
	res, err := r.db.Exec(`DELETE FROM mentoring_sessions WHERE id = $1`, id)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) BookSession(userID, sessionID string) error {
	// Atomic: only insert if capacity not exceeded and user not already booked
	res, err := r.db.Exec(`
		INSERT INTO mentoring_bookings (user_id, session_id)
		SELECT $1, $2
		WHERE EXISTS (
			SELECT 1 FROM mentoring_sessions
			WHERE id = $2 AND current_attendees < max_attendees
		)
		AND NOT EXISTS (
			SELECT 1 FROM mentoring_bookings WHERE user_id = $1 AND session_id = $2
		)`, userID, sessionID)
	if err != nil {
		return err
	}
	rows, _ := res.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("session is full or already booked")
	}
	// Increment counter
	_, err = r.db.Exec(`UPDATE mentoring_sessions SET current_attendees = current_attendees + 1 WHERE id = $1`, sessionID)
	return err
}

func (r *PostgresRepository) ListUserBookings(userID string) []domain.MentoringSession {
	rows, err := r.db.Query(`
		SELECT s.id, s.monitor_id, s.monitor_name, s.monitor_username, s.course_id, s.course_ids, s.title, s.description, s.platform, s.session_url, s.recording_url, s.scheduled_at, s.duration_minutes, s.status, s.max_attendees, s.current_attendees, s.created_at, s.updated_at 
		FROM mentoring_sessions s
		JOIN mentoring_bookings b ON s.id = b.session_id
		WHERE b.user_id = $1
		ORDER BY s.scheduled_at ASC`, userID)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var sessions []domain.MentoringSession
	for rows.Next() {
		var s domain.MentoringSession
		var courseIDs []byte
		rows.Scan(&s.ID, &s.MonitorID, &s.MonitorName, &s.MonitorUsername, &s.CourseID, &courseIDs, &s.Title, &s.Description, &s.Platform, &s.SessionURL, &s.RecordingURL, &s.ScheduledAt, &s.DurationMinutes, &s.Status, &s.MaxAttendees, &s.CurrentAttendees, &s.CreatedAt, &s.UpdatedAt)
		json.Unmarshal(courseIDs, &s.CourseIDs)
		sessions = append(sessions, s)
	}
	return sessions
}

// --- Progress & Enrollment ---

func (r *PostgresRepository) GetProgress(userID string) domain.Progress {
	row := r.db.QueryRow(`SELECT user_id, completed_lessons, completed_content, last_completion_date FROM user_progress WHERE user_id = $1`, userID)
	var p domain.Progress
	var completedLessons, completedContent []byte
	err := row.Scan(&p.UserID, &completedLessons, &completedContent, &p.LastCompletionDate)
	if err != nil {
		return domain.Progress{UserID: userID, CompletedLessons: make(map[string]bool), CompletedContent: make(map[string]int)}
	}
	json.Unmarshal(completedLessons, &p.CompletedLessons)
	json.Unmarshal(completedContent, &p.CompletedContent)
	return p
}

func (r *PostgresRepository) SaveProgress(p domain.Progress) {
	completedLessons, _ := json.Marshal(p.CompletedLessons)
	completedContent, _ := json.Marshal(p.CompletedContent)
	_, err := r.db.Exec(`
		INSERT INTO user_progress (user_id, completed_lessons, completed_content, last_completion_date)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id) DO UPDATE SET
			completed_lessons = EXCLUDED.completed_lessons, completed_content = EXCLUDED.completed_content, last_completion_date = EXCLUDED.last_completion_date`,
		p.UserID, completedLessons, completedContent, p.LastCompletionDate,
	)
	if err != nil {
		fmt.Printf("Error saving progress: %v\n", err)
	}
}

func (r *PostgresRepository) GetCourseProgress(userID, courseID string) (domain.CourseProgress, bool) {
	row := r.db.QueryRow(`SELECT user_id, course_id, class_index, page_index, view_mode, activity_scores, completed, updated_at FROM course_progress WHERE user_id = $1 AND course_id = $2`, userID, courseID)
	var p domain.CourseProgress
	var activityScores []byte
	err := row.Scan(&p.UserID, &p.CourseID, &p.ClassIndex, &p.PageIndex, &p.ViewMode, &activityScores, &p.Completed, &p.UpdatedAt)
	if err != nil {
		return domain.CourseProgress{UserID: userID, CourseID: courseID, ActivityScores: make(map[string]int), UpdatedAt: time.Now()}, false
	}
	json.Unmarshal(activityScores, &p.ActivityScores)
	return p, true
}

func (r *PostgresRepository) ListCourseProgressByUser(userID string) []domain.CourseProgress {
	rows, err := r.db.Query(`SELECT user_id, course_id, class_index, page_index, view_mode, activity_scores, completed, updated_at FROM course_progress WHERE user_id = $1`, userID)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.CourseProgress
	for rows.Next() {
		var p domain.CourseProgress
		var activityScores []byte
		rows.Scan(&p.UserID, &p.CourseID, &p.ClassIndex, &p.PageIndex, &p.ViewMode, &activityScores, &p.Completed, &p.UpdatedAt)
		json.Unmarshal(activityScores, &p.ActivityScores)
		list = append(list, p)
	}
	return list
}

func (r *PostgresRepository) SaveCourseProgress(p domain.CourseProgress) {
	activityScores, _ := json.Marshal(p.ActivityScores)
	_, err := r.db.Exec(`
		INSERT INTO course_progress (user_id, course_id, class_index, page_index, view_mode, activity_scores, completed, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
		ON CONFLICT (user_id, course_id) DO UPDATE SET
			class_index = EXCLUDED.class_index, page_index = EXCLUDED.page_index, view_mode = EXCLUDED.view_mode, activity_scores = EXCLUDED.activity_scores, completed = EXCLUDED.completed, updated_at = NOW()`,
		p.UserID, p.CourseID, p.ClassIndex, p.PageIndex, p.ViewMode, activityScores, p.Completed,
	)
	if err != nil {
		fmt.Printf("Error saving course progress: %v\n", err)
	}
}

func (r *PostgresRepository) ListMyCourseProgress(userID string) []domain.CourseProgress {
	rows, err := r.db.Query(`SELECT user_id, course_id, class_index, page_index, view_mode, activity_scores, completed, updated_at FROM course_progress WHERE user_id = $1 ORDER BY updated_at DESC`, userID)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.CourseProgress
	for rows.Next() {
		var p domain.CourseProgress
		var activityScores []byte
		rows.Scan(&p.UserID, &p.CourseID, &p.ClassIndex, &p.PageIndex, &p.ViewMode, &activityScores, &p.Completed, &p.UpdatedAt)
		json.Unmarshal(activityScores, &p.ActivityScores)
		list = append(list, p)
	}
	return list
}

func (r *PostgresRepository) GetCourseEnrollment(userID, courseID string) (domain.CourseEnrollment, bool) {
	row := r.db.QueryRow(`SELECT user_id, course_id, status, created_at, updated_at FROM course_enrollments WHERE user_id = $1 AND course_id = $2`, userID, courseID)
	var e domain.CourseEnrollment
	err := row.Scan(&e.UserID, &e.CourseID, &e.Status, &e.CreatedAt, &e.UpdatedAt)
	if err != nil {
		return e, false
	}
	return e, true
}

func (r *PostgresRepository) EnrollInCourse(userID, courseID string) domain.CourseEnrollment {
	e := domain.CourseEnrollment{
		UserID:    userID,
		CourseID:  courseID,
		Status:    domain.EnrollmentStatusEnrolled,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	_, err := r.db.Exec(`
		INSERT INTO course_enrollments (user_id, course_id, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, course_id) DO NOTHING`,
		e.UserID, e.CourseID, e.Status, e.CreatedAt, e.UpdatedAt,
	)
	if err != nil {
		fmt.Printf("Error enrolling in course: %v\n", err)
	}
	return e
}

func (r *PostgresRepository) MarkCourseCompleted(userID, courseID string) (domain.CourseEnrollment, bool) {
	res, err := r.db.Exec(`UPDATE course_enrollments SET status = $1, updated_at = NOW() WHERE user_id = $2 AND course_id = $3`, domain.EnrollmentStatusCompleted, userID, courseID)
	if err != nil {
		return domain.CourseEnrollment{}, false
	}
	rows, _ := res.RowsAffected()
	if rows == 0 {
		return domain.CourseEnrollment{}, false
	}
	return r.GetCourseEnrollment(userID, courseID)
}

// --- Catalog & Admin ---

func (r *PostgresRepository) GetContentCatalog() ([]byte, bool) {
	var payload []byte
	err := r.db.QueryRow(`SELECT payload FROM lms_content_catalog WHERE id = 'default'`).Scan(&payload)
	if err != nil {
		return nil, false
	}
	return payload, true
}

func (r *PostgresRepository) ReplaceContentCatalog(payload []byte) {
	r.db.Exec(`
		INSERT INTO lms_content_catalog (id, payload, updated_at)
		VALUES ('default', $1, NOW())
		ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
		payload,
	)
}

func (r *PostgresRepository) AppendContentCatalogVersion(actorID string, payload []byte) {
	r.db.Exec(`INSERT INTO lms_content_catalog_versions (actor_id, payload, created_at) VALUES ($1, $2, NOW())`, actorID, payload)
}

func (r *PostgresRepository) GetContentCatalogState() domain.ContentCatalogState {
	var state domain.ContentCatalogState
	r.db.QueryRow(`SELECT published_version FROM lms_content_catalog_state WHERE id = 'default'`).Scan(&state.PublishedVersion)
	r.db.QueryRow(`SELECT COALESCE(MAX(version), 0) FROM lms_content_catalog_versions`).Scan(&state.LatestVersion)
	return state
}

func (r *PostgresRepository) SetPublishedContentCatalogVersion(version int) bool {
	res, err := r.db.Exec(`
		INSERT INTO lms_content_catalog_state (id, published_version, updated_at)
		VALUES ('default', $1, NOW())
		ON CONFLICT (id) DO UPDATE SET published_version = EXCLUDED.published_version, updated_at = NOW()`,
		version,
	)
	if err != nil { return false }
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) ListContentCatalogVersions(limit int) []domain.ContentCatalogVersion {
	rows, err := r.db.Query(`SELECT version, actor_id, created_at FROM lms_content_catalog_versions ORDER BY version DESC LIMIT $1`, limit)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.ContentCatalogVersion
	for rows.Next() {
		var v domain.ContentCatalogVersion
		rows.Scan(&v.Version, &v.ActorID, &v.CreatedAt)
		list = append(list, v)
	}
	return list
}

func (r *PostgresRepository) CountAuditActions(userID, action, entity, entityID string, since time.Time) int {
	query := `SELECT COUNT(*) FROM audit_logs WHERE actor_id = $1 AND action = $2`
	args := []interface{}{userID, action}
	paramIdx := 2

	if entity != "" {
		paramIdx++
		query += fmt.Sprintf(` AND entity = $%d`, paramIdx)
		args = append(args, entity)
	}
	if entityID != "" {
		paramIdx++
		query += fmt.Sprintf(` AND entity_id = $%d`, paramIdx)
		args = append(args, entityID)
	}
	if !since.IsZero() {
		paramIdx++
		query += fmt.Sprintf(` AND created_at >= $%d`, paramIdx)
		args = append(args, since)
	}

	var count int
	r.db.QueryRow(query, args...).Scan(&count)
	return count
}

func (r *PostgresRepository) AddAuditLog(log domain.AuditLog) {
	meta, _ := json.Marshal(log.Meta)
	_, err := r.db.Exec(`
		INSERT INTO audit_logs (id, actor_id, action, entity, entity_id, meta, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		log.ID, log.ActorID, log.Action, log.Entity, log.EntityID, meta, log.CreatedAt,
	)
	if err != nil {
		fmt.Printf("Error adding audit log: %v\n", err)
	}
}

func (r *PostgresRepository) ListAuditLogs() []domain.AuditLog {
	rows, err := r.db.Query(`SELECT id, actor_id, action, entity, entity_id, meta, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 500`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var logs []domain.AuditLog
	for rows.Next() {
		var l domain.AuditLog
		var meta []byte
		rows.Scan(&l.ID, &l.ActorID, &l.Action, &l.Entity, &l.EntityID, &meta, &l.CreatedAt)
		json.Unmarshal(meta, &l.Meta)
		logs = append(logs, l)
	}
	return logs
}

func (r *PostgresRepository) CountMetrics() map[string]int {
	m := make(map[string]int)
	var users, posts, replies, reports int
	r.db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&users)
	r.db.QueryRow(`SELECT COUNT(*) FROM community_posts WHERE hidden = false`).Scan(&posts)
	r.db.QueryRow(`SELECT COUNT(*) FROM community_replies`).Scan(&replies)
	r.db.QueryRow(`SELECT COUNT(*) FROM community_reports WHERE status = 'open'`).Scan(&reports)
	m["users"] = users
	m["communityPosts"] = posts
	m["communityReplies"] = replies
	m["communityReports"] = reports
	return m
}

func (r *PostgresRepository) ExistsAuditAction(userID, action, entity, entityID string) bool {
	return r.CountAuditActions(userID, action, entity, entityID, time.Time{}) > 0
}

func (r *PostgresRepository) InvalidateRankingsCache() {
	// Rankings are already served fresh from the DB — no cache to invalidate.
}

func (r *PostgresRepository) CountCourseReviews(courseID string) int {
	var count int
	r.db.QueryRow(`SELECT COUNT(*) FROM course_reviews WHERE course_id = $1`, courseID).Scan(&count)
	return count
}

// --- Shop, Metadata & Reviews ---

func (r *PostgresRepository) ListShopItems() []domain.ShopItem {
	// For now, shop items are static in the code or could be in a table.
	// Since the user asked for SQL PURO, I should probably have a shop_items table.
	// But let's check if there is one.
	rows, err := r.db.Query(`SELECT id, kind, name, description, xp_price, rarity, preview FROM shop_items`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var items []domain.ShopItem
	for rows.Next() {
		var i domain.ShopItem
		rows.Scan(&i.ID, &i.Kind, &i.Name, &i.Description, &i.XPPrice, &i.Rarity, &i.Preview)
		items = append(items, i)
	}
	return items
}

func (r *PostgresRepository) UnlockShopItem(userID, itemID string) (domain.User, error) {
	tx, err := r.db.Begin()
	if err != nil {
		return domain.User{}, err
	}
	defer tx.Rollback()

	// Read user from the transaction
	row := tx.QueryRow(`
		SELECT u.id, u.name, u.username, u.university, u.bio, u.links, u.email, u.avatar_preset, u.password_hash, u.role, COALESCE(s.plan, ''), u.is_active, u.monitor_course_ids, u.hours_taught, u.global_xp, u.domain_xp, u.skills, u.level, u.streak, u.achievements, u.unlocked_items, u.equipped_frame, u.equipped_badge, u.equipped_badges, u.equipped_icon, u.mentoring_sessions_used, s.plan_expires_at, s.trial_sandbox_completed
		FROM users u LEFT JOIN user_subscriptions s ON u.id = s.user_id WHERE u.id = $1`, userID)
	u, ok := r.scanUser(row)
	if !ok {
		return u, errors.New("user not found")
	}

	// Check if already unlocked
	for _, id := range u.UnlockedItems {
		if id == itemID {
			return u, errors.New("item already unlocked")
		}
	}

	// Get item price
	var price int
	err = tx.QueryRow(`SELECT xp_price FROM shop_items WHERE id = $1`, itemID).Scan(&price)
	if err != nil {
		return u, errors.New("item not found")
	}

	if u.GlobalXP < price {
		return u, errors.New("insufficient XP")
	}

	u.GlobalXP -= price
	u.UnlockedItems = append(u.UnlockedItems, itemID)

	unlockedItems, _ := json.Marshal(u.UnlockedItems)
	_, err = tx.Exec(`UPDATE users SET global_xp = $1, unlocked_items = $2, updated_at = NOW() WHERE id = $3`, u.GlobalXP, unlockedItems, u.ID)
	if err != nil {
		return u, err
	}

	if err := tx.Commit(); err != nil {
		return u, err
	}
	return u, nil
}

func (r *PostgresRepository) EquipShopItem(userID, itemID string) (domain.User, error) {
	u, ok := r.GetUser(userID)
	if !ok {
		return u, errors.New("user not found")
	}

	// Check if unlocked
	unlocked := false
	for _, id := range u.UnlockedItems {
		if id == itemID {
			unlocked = true
			break
		}
	}
	if !unlocked {
		return u, errors.New("item not unlocked")
	}

	// Get item kind to know where to equip
	var kind string
	err := r.db.QueryRow(`SELECT kind FROM shop_items WHERE id = $1`, itemID).Scan(&kind)
	if err != nil {
		return u, errors.New("item not found")
	}

	switch kind {
	case "frame":
		u.EquippedFrame = itemID
	case "badge":
		// This is for the primary badge
		u.EquippedBadge = itemID
	case "icon":
		u.EquippedIcon = itemID
	default:
		return u, errors.New("invalid item kind")
	}

	r.SaveUser(u)
	return u, nil
}

func (r *PostgresRepository) GetCourseMetadata(courseID string) (domain.CourseMetadata, bool) {
	row := r.db.QueryRow(`SELECT course_id, what_you_will_learn, skills, estimated_duration_hours, level, rating_average, rating_count, updated_at FROM course_metadata WHERE course_id = $1`, courseID)
	var m domain.CourseMetadata
	var learn, skills []byte
	err := row.Scan(&m.CourseID, &learn, &skills, &m.EstimatedDurationHours, &m.Level, &m.RatingAverage, &m.RatingCount, &m.UpdatedAt)
	if err != nil {
		return m, false
	}
	json.Unmarshal(learn, &m.WhatYouWillLearn)
	json.Unmarshal(skills, &m.Skills)
	return m, true
}

func (r *PostgresRepository) UpsertCourseMetadata(m domain.CourseMetadata) {
	learn, _ := json.Marshal(m.WhatYouWillLearn)
	skills, _ := json.Marshal(m.Skills)
	_, err := r.db.Exec(`
		INSERT INTO course_metadata (course_id, what_you_will_learn, skills, estimated_duration_hours, level, rating_average, rating_count, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
		ON CONFLICT (course_id) DO UPDATE SET
			what_you_will_learn = EXCLUDED.what_you_will_learn, skills = EXCLUDED.skills, estimated_duration_hours = EXCLUDED.estimated_duration_hours, level = EXCLUDED.level, rating_average = EXCLUDED.rating_average, rating_count = EXCLUDED.rating_count, updated_at = NOW()`,
		m.CourseID, learn, skills, m.EstimatedDurationHours, m.Level, m.RatingAverage, m.RatingCount,
	)
	if err != nil {
		fmt.Printf("Error upserting metadata: %v\n", err)
	}
}

func (r *PostgresRepository) ListCourseReviews(courseID string, limit int) []domain.CourseReview {
	if limit <= 0 {
		limit = 10
	}
	rows, err := r.db.Query(`SELECT id, course_id, user_id, user_name, rating, comment, created_at, updated_at FROM course_reviews WHERE course_id = $1 ORDER BY created_at DESC LIMIT $2`, courseID, limit)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var reviews []domain.CourseReview
	for rows.Next() {
		var r domain.CourseReview
		rows.Scan(&r.ID, &r.CourseID, &r.UserID, &r.UserName, &r.Rating, &r.Comment, &r.CreatedAt, &r.UpdatedAt)
		reviews = append(reviews, r)
	}
	return reviews
}

func (r *PostgresRepository) UpsertCourseReview(rev domain.CourseReview) domain.CourseReview {
	_, err := r.db.Exec(`
		INSERT INTO course_reviews (id, course_id, user_id, user_name, rating, comment, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
		ON CONFLICT (id) DO UPDATE SET
			rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = NOW()`,
		rev.ID, rev.CourseID, rev.UserID, rev.UserName, rev.Rating, rev.Comment, rev.CreatedAt,
	)
	if err != nil {
		fmt.Printf("Error upserting review: %v\n", err)
	}
	return rev
}

// --- Proposals ---

func (r *PostgresRepository) CreateProposal(p domain.ContentProposal) domain.ContentProposal {
	// We need a payload for the proposal data
	var payload []byte
	if p.LearningPath != nil {
		payload, _ = json.Marshal(p.LearningPath)
	} else if p.GuidedCourse != nil {
		payload, _ = json.Marshal(p.GuidedCourse)
	} else if p.Module != nil {
		payload, _ = json.Marshal(p.Module)
	} else if p.Lesson != nil {
		payload, _ = json.Marshal(p.Lesson)
	} else if p.Content != nil {
		payload, _ = json.Marshal(p.Content)
	} else if p.XPConfig != nil {
		payload, _ = json.Marshal(p.XPConfig)
	}

	_, err := r.db.Exec(`
		INSERT INTO content_proposals (id, author_id, author_name, author_role, target, operation, entity_id, title, summary, status, payload, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())`,
		p.ID, p.AuthorID, p.AuthorName, p.AuthorRole, p.Target, p.Operation, p.EntityID, p.Title, p.Summary, p.Status, payload,
	)
	if err != nil {
		fmt.Printf("Error creating proposal: %v\n", err)
	}
	return p
}

func (r *PostgresRepository) GetProposal(id string) (domain.ContentProposal, bool) {
	row := r.db.QueryRow(`SELECT id, author_id, author_name, author_role, target, operation, entity_id, title, summary, status, payload, review_note, reviewed_by, reviewed_at, created_at, updated_at FROM content_proposals WHERE id = $1`, id)
	var p domain.ContentProposal
	var payload []byte
	var reviewNote, reviewedBy sql.NullString
	var reviewedAt sql.NullTime
	err := row.Scan(&p.ID, &p.AuthorID, &p.AuthorName, &p.AuthorRole, &p.Target, &p.Operation, &p.EntityID, &p.Title, &p.Summary, &p.Status, &payload, &reviewNote, &reviewedBy, &reviewedAt, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return p, false
	}
	p.ReviewNote = reviewNote.String
	p.ReviewedBy = reviewedBy.String
	if reviewedAt.Valid {
		p.ReviewedAt = &reviewedAt.Time
	}
	
	// Unmarshal payload back into the appropriate struct
	switch p.Target {
	case domain.ProposalTargetLearningPath:
		json.Unmarshal(payload, &p.LearningPath)
	case domain.ProposalTargetGuidedCourse:
		json.Unmarshal(payload, &p.GuidedCourse)
	case domain.ProposalTargetModule:
		json.Unmarshal(payload, &p.Module)
	case domain.ProposalTargetLesson:
		json.Unmarshal(payload, &p.Lesson)
	case domain.ProposalTargetContent:
		json.Unmarshal(payload, &p.Content)
	case domain.ProposalTargetXPConfig:
		json.Unmarshal(payload, &p.XPConfig)
	}

	return p, true
}

func (r *PostgresRepository) UpdateProposal(p domain.ContentProposal) bool {
	res, err := r.db.Exec(`
		UPDATE content_proposals SET
			status = $1, review_note = $2, reviewed_by = $3, reviewed_at = $4, updated_at = NOW()
		WHERE id = $5`,
		p.Status, p.ReviewNote, p.ReviewedBy, p.ReviewedAt, p.ID,
	)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) ListProposals(status string) []domain.ContentProposal {
	query := `SELECT id, author_id, author_name, author_role, target, operation, entity_id, title, summary, status, payload, review_note, reviewed_by, reviewed_at, created_at, updated_at FROM content_proposals`
	if status != "" && status != "all" {
		query += ` WHERE status = $1`
	}
	query += ` ORDER BY updated_at DESC`

	var rows *sql.Rows
	var err error
	if status != "" && status != "all" {
		rows, err = r.db.Query(query, status)
	} else {
		rows, err = r.db.Query(query)
	}
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.ContentProposal
	for rows.Next() {
		var p domain.ContentProposal
		var payload []byte
		var reviewNote, reviewedBy sql.NullString
		var reviewedAt sql.NullTime
		rows.Scan(&p.ID, &p.AuthorID, &p.AuthorName, &p.AuthorRole, &p.Target, &p.Operation, &p.EntityID, &p.Title, &p.Summary, &p.Status, &payload, &reviewNote, &reviewedBy, &reviewedAt, &p.CreatedAt, &p.UpdatedAt)
		
		p.ReviewNote = reviewNote.String
		p.ReviewedBy = reviewedBy.String
		if reviewedAt.Valid {
			p.ReviewedAt = &reviewedAt.Time
		}
		list = append(list, p)
	}
	return list
}

func (r *PostgresRepository) ListProposalsByAuthor(authorID, status string) []domain.ContentProposal {
	query := `SELECT id, author_id, author_name, author_role, target, operation, entity_id, title, summary, status, payload, review_note, reviewed_by, reviewed_at, created_at, updated_at FROM content_proposals WHERE author_id = $1`
	if status != "" && status != "all" {
		query += ` AND status = $2`
	}
	query += ` ORDER BY updated_at DESC`

	var rows *sql.Rows
	var err error
	if status != "" && status != "all" {
		rows, err = r.db.Query(query, authorID, status)
	} else {
		rows, err = r.db.Query(query, authorID)
	}
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.ContentProposal
	for rows.Next() {
		var p domain.ContentProposal
		var payload []byte
		var reviewNote, reviewedBy sql.NullString
		var reviewedAt sql.NullTime
		rows.Scan(&p.ID, &p.AuthorID, &p.AuthorName, &p.AuthorRole, &p.Target, &p.Operation, &p.EntityID, &p.Title, &p.Summary, &p.Status, &payload, &reviewNote, &reviewedBy, &reviewedAt, &p.CreatedAt, &p.UpdatedAt)
		
		p.ReviewNote = reviewNote.String
		p.ReviewedBy = reviewedBy.String
		if reviewedAt.Valid {
			p.ReviewedAt = &reviewedAt.Time
		}
		list = append(list, p)
	}
	return list
}

func (r *PostgresRepository) RecordClientError(userID string, log domain.AuditLog) error {
	r.AddAuditLog(log)
	return nil
}

func (r *PostgresRepository) RecordMonitorLoginAttempt(userID, outcome, reason string) {
	r.AddAuditLog(domain.AuditLog{
		ActorID:  userID,
		Action:   "monitor_login_attempt",
		Entity:   "user",
		EntityID: userID,
		Meta: map[string]string{
			"outcome": outcome,
			"reason":  reason,
		},
		CreatedAt: time.Now(),
	})
}

// --- LMS Content ---

func (r *PostgresRepository) ListLearningPaths() []domain.LearningPath {
	rows, err := r.db.Query(`SELECT id, slug, domain, title, description, level FROM learning_paths ORDER BY id ASC`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.LearningPath
	for rows.Next() {
		var p domain.LearningPath
		rows.Scan(&p.ID, &p.Slug, &p.Domain, &p.Title, &p.Description, &p.Level)
		list = append(list, p)
	}
	return list
}

func (r *PostgresRepository) GetLearningPath(id string) (domain.LearningPath, bool) {
	row := r.db.QueryRow(`SELECT id, slug, domain, title, description, level FROM learning_paths WHERE id = $1`, id)
	var p domain.LearningPath
	err := row.Scan(&p.ID, &p.Slug, &p.Domain, &p.Title, &p.Description, &p.Level)
	if err != nil {
		return p, false
	}
	return p, true
}

func (r *PostgresRepository) ListGuidedCourses() []domain.GuidedCourse {
	rows, err := r.db.Query(`SELECT id, learning_path_id, title, description, video_url, requires_plan, monitor_ids FROM guided_courses ORDER BY created_at DESC`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.GuidedCourse
	for rows.Next() {
		var c domain.GuidedCourse
		var monitors []byte
		rows.Scan(&c.ID, &c.LearningPathID, &c.Title, &c.Description, &c.VideoURL, &c.RequiresPlan, &monitors)
		json.Unmarshal(monitors, &c.MonitorIDs)
		list = append(list, c)
	}
	return list
}

func (r *PostgresRepository) GetGuidedCourse(id string) (domain.GuidedCourse, bool) {
	row := r.db.QueryRow(`SELECT id, learning_path_id, title, description, video_url, requires_plan, monitor_ids FROM guided_courses WHERE id = $1`, id)
	var c domain.GuidedCourse
	var monitors []byte
	err := row.Scan(&c.ID, &c.LearningPathID, &c.Title, &c.Description, &c.VideoURL, &c.RequiresPlan, &monitors)
	if err != nil {
		return c, false
	}
	json.Unmarshal(monitors, &c.MonitorIDs)
	return c, true
}

func (r *PostgresRepository) GetModule(id string) (domain.Module, bool) {
	row := r.db.QueryRow(`SELECT id, learning_path_id, guided_course_id, title, ordinal, created_at, updated_at FROM modules WHERE id = $1`, id)
	var m domain.Module
	var courseID sql.NullString
	err := row.Scan(&m.ID, &m.LearningPathID, &courseID, &m.Title, &m.Order, &m.CreatedAt, &m.UpdatedAt)
	if err != nil {
		return m, false
	}
	m.GuidedCourseID = courseID.String
	return m, true
}

func (r *PostgresRepository) GetLesson(id string) (domain.Lesson, bool) {
	row := r.db.QueryRow(`SELECT id, module_id, title, summary, theory, video_url, monitor_ids, created_at, updated_at FROM lessons WHERE id = $1`, id)
	var l domain.Lesson
	var monitors []byte
	err := row.Scan(&l.ID, &l.ModuleID, &l.Title, &l.Summary, &l.Theory, &l.VideoURL, &monitors, &l.CreatedAt, &l.UpdatedAt)
	if err != nil {
		return l, false
	}
	json.Unmarshal(monitors, &l.MonitorIDs)
	return l, true
}

func (r *PostgresRepository) GetContent(id string) (domain.ContentItem, bool) {
	row := r.db.QueryRow(`SELECT id, lesson_id, type, title, statement, language, runtime_profile, test_cases, xp_reward, skill_rewards, execution_timeout_seconds, consumes_execution_quota, created_at, updated_at FROM content_items WHERE id = $1`, id)
	var c domain.ContentItem
	var testCases, skillRewards []byte
	err := row.Scan(&c.ID, &c.LessonID, &c.Type, &c.Title, &c.Statement, &c.Language, &c.RuntimeProfile, &testCases, &c.XPReward, &skillRewards, &c.ExecutionTimeoutSeconds, &c.ConsumesExecutionQuota, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		return c, false
	}
	json.Unmarshal(testCases, &c.TestCases)
	if len(skillRewards) > 0 {
		json.Unmarshal(skillRewards, &c.SkillRewards)
	}
	return c, true
}
func (r *PostgresRepository) HardDeleteUser(id string) bool {
	res, err := r.db.Exec(`DELETE FROM users WHERE id = $1`, id)
	if err != nil {
		return false
	}
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) GetAuthRateLimitConfig() domain.AuthRateLimitConfig {
	val, err := r.redis.Get(context.Background(), "config:auth_rate_limit").Bytes()
	if err == nil {
		var cfg domain.AuthRateLimitConfig
		if json.Unmarshal(val, &cfg) == nil {
			return cfg
		}
	}
	return domain.AuthRateLimitConfig{WindowSeconds: 300, MaxEvents: 20}
}

func (r *PostgresRepository) SetAuthRateLimitConfig(config domain.AuthRateLimitConfig) {
	jsonBytes, err := json.Marshal(config)
	if err != nil {
		fmt.Printf("Error marshaling auth rate limit config: %v\n", err)
		return
	}
	r.redis.Set(context.Background(), "config:auth_rate_limit", jsonBytes, 0)
}

func (r *PostgresRepository) UpsertLearningPath(lp domain.LearningPath) {
	_, err := r.db.Exec(`
		INSERT INTO learning_paths (id, slug, domain, title, description, level)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (id) DO UPDATE SET
			slug = EXCLUDED.slug, domain = EXCLUDED.domain, title = EXCLUDED.title, description = EXCLUDED.description, level = EXCLUDED.level`,
		lp.ID, lp.Slug, lp.Domain, lp.Title, lp.Description, lp.Level,
	)
	if err != nil {
		fmt.Printf("Error upserting learning path: %v\n", err)
	}
}

func (r *PostgresRepository) UpsertGuidedCourse(gc domain.GuidedCourse) {
	monitors, _ := json.Marshal(gc.MonitorIDs)
	_, err := r.db.Exec(`
		INSERT INTO guided_courses (id, learning_path_id, title, description, video_url, requires_plan, monitor_ids)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (id) DO UPDATE SET
			learning_path_id = EXCLUDED.learning_path_id, title = EXCLUDED.title, description = EXCLUDED.description, video_url = EXCLUDED.video_url, requires_plan = EXCLUDED.requires_plan, monitor_ids = EXCLUDED.monitor_ids`,
		gc.ID, gc.LearningPathID, gc.Title, gc.Description, gc.VideoURL, gc.RequiresPlan, monitors,
	)
	if err != nil {
		fmt.Printf("Error upserting guided course: %v\n", err)
	}
}

func (r *PostgresRepository) UpsertModule(m domain.Module) {
	_, err := r.db.Exec(`
		INSERT INTO modules (id, learning_path_id, guided_course_id, title, ordinal, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE SET
			learning_path_id = EXCLUDED.learning_path_id, guided_course_id = EXCLUDED.guided_course_id, title = EXCLUDED.title, ordinal = EXCLUDED.ordinal, updated_at = NOW()`,
		m.ID, m.LearningPathID, m.GuidedCourseID, m.Title, m.Order,
	)
	if err != nil {
		fmt.Printf("Error upserting module: %v\n", err)
	}
}

func (r *PostgresRepository) UpsertLesson(l domain.Lesson) {
	monitors, _ := json.Marshal(l.MonitorIDs)
	_, err := r.db.Exec(`
		INSERT INTO lessons (id, module_id, title, summary, theory, video_url, monitor_ids, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE SET
			module_id = EXCLUDED.module_id, title = EXCLUDED.title, summary = EXCLUDED.summary, theory = EXCLUDED.theory, video_url = EXCLUDED.video_url, monitor_ids = EXCLUDED.monitor_ids, updated_at = NOW()`,
		l.ID, l.ModuleID, l.Title, l.Summary, l.Theory, l.VideoURL, monitors,
	)
	if err != nil {
		fmt.Printf("Error upserting lesson: %v\n", err)
	}
}

func (r *PostgresRepository) UpsertContent(c domain.ContentItem) {
	testCases, _ := json.Marshal(c.TestCases)
	skillRewards, _ := json.Marshal(c.SkillRewards)
	monitors, _ := json.Marshal(c.MonitorIDs)
	_, err := r.db.Exec(`
		INSERT INTO content_items (id, lesson_id, type, title, statement, language, runtime_profile, monitor_ids, test_cases, xp_reward, skill_rewards, execution_timeout_seconds, consumes_execution_quota, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE SET
			lesson_id = EXCLUDED.lesson_id, type = EXCLUDED.type, title = EXCLUDED.title, statement = EXCLUDED.statement, language = EXCLUDED.language, runtime_profile = EXCLUDED.runtime_profile, monitor_ids = EXCLUDED.monitor_ids, test_cases = EXCLUDED.test_cases, xp_reward = EXCLUDED.xp_reward, skill_rewards = EXCLUDED.skill_rewards, execution_timeout_seconds = EXCLUDED.execution_timeout_seconds, consumes_execution_quota = EXCLUDED.consumes_execution_quota, updated_at = NOW()`,
		c.ID, c.LessonID, c.Type, c.Title, c.Statement, c.Language, c.RuntimeProfile, monitors, testCases, c.XPReward, skillRewards, c.ExecutionTimeoutSeconds, c.ConsumesExecutionQuota,
	)
	if err != nil {
		fmt.Printf("Error upserting content item: %v\n", err)
	}
}

func (r *PostgresRepository) UpdateXPConfig(config domain.XPConfig) {
	r.SetXPConfig(config)
}

func (r *PostgresRepository) DeleteLearningPath(id string) bool {
	res, _ := r.db.Exec(`DELETE FROM learning_paths WHERE id = $1`, id)
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) DeleteGuidedCourse(id string) bool {
	res, _ := r.db.Exec(`DELETE FROM guided_courses WHERE id = $1`, id)
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) DeleteModule(id string) bool {
	res, _ := r.db.Exec(`DELETE FROM modules WHERE id = $1`, id)
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) DeleteLesson(id string) bool {
	res, _ := r.db.Exec(`DELETE FROM lessons WHERE id = $1`, id)
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) DeleteContent(id string) bool {
	res, _ := r.db.Exec(`DELETE FROM content_items WHERE id = $1`, id)
	rows, _ := res.RowsAffected()
	return rows > 0
}

func (r *PostgresRepository) SetXPConfig(config domain.XPConfig) {
	jsonBytes, err := json.Marshal(config)
	if err != nil {
		fmt.Printf("Error marshaling XP config: %v\n", err)
		return
	}
	r.redis.Set(context.Background(), "config:xp", jsonBytes, 0)
}

func (r *PostgresRepository) GetContentCatalogVersion(version int) (domain.ContentCatalogVersion, bool) {
	var v domain.ContentCatalogVersion
	err := r.db.QueryRow(`SELECT version, actor_id, payload, created_at FROM lms_content_catalog_versions WHERE version = $1`, version).Scan(&v.Version, &v.ActorID, &v.Payload, &v.CreatedAt)
	if err != nil {
		return v, false
	}
	return v, true
}

func (r *PostgresRepository) ListPaymentEvents() []domain.PaymentEvent {
	rows, err := r.db.Query(`
		SELECT id, user_id, plan, amount_cop, status, idempotency_key, provider, provider_reference, provider_payload, confirmed_at, created_at
		FROM payment_events ORDER BY created_at DESC`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	var list []domain.PaymentEvent
	for rows.Next() {
		list = append(list, scanPaymentEvent(rows))
	}
	return list
}

func (r *PostgresRepository) ListExpiringSubscriptions(days int) []domain.User {
	rows, err := r.db.Query(`
		SELECT u.id, u.name, u.username, u.university, u.bio, u.links, u.email, u.avatar_preset, u.password_hash, u.role, COALESCE(s.plan, ''), u.is_active, u.monitor_course_ids, u.hours_taught, u.global_xp, u.domain_xp, u.skills, u.level, u.streak, u.achievements, u.unlocked_items, u.equipped_frame, u.equipped_badge, u.equipped_badges, u.equipped_icon, u.mentoring_sessions_used, s.plan_expires_at, s.trial_sandbox_completed
		FROM users u
		JOIN user_subscriptions s ON u.id = s.user_id
		WHERE s.plan_expires_at BETWEEN NOW() AND NOW() + $1::interval
		AND u.role = 'user'`, fmt.Sprintf("%d days", days))
	if err != nil {
		return nil
	}
	defer rows.Close()

	var users []domain.User
	for rows.Next() {
		var u domain.User
		var domainXP, skillsXP, links, monitorCourseIDs, achievements, unlockedItems, equippedBadges []byte
		var planExpiresAt sql.NullTime
		var trialSandboxCompleted sql.NullBool
		rows.Scan(&u.ID, &u.Name, &u.Username, &u.University, &u.Bio, &links, &u.Email, &u.AvatarPreset, &u.Password, &u.Role, &u.Plan, &u.IsActive, &monitorCourseIDs, &u.HoursTaught, &u.GlobalXP, &domainXP, &skillsXP, &u.Level, &u.Streak, &achievements, &unlockedItems, &u.EquippedFrame, &u.EquippedBadge, &equippedBadges, &u.EquippedIcon, &u.MentoringSessionsUsed, &planExpiresAt, &trialSandboxCompleted)
		if planExpiresAt.Valid {
			u.PlanExpiresAt = &planExpiresAt.Time
		}
		if trialSandboxCompleted.Valid {
			u.TrialSandboxCompleted = trialSandboxCompleted.Bool
		}
		json.Unmarshal(domainXP, &u.DomainXP)
		json.Unmarshal(links, &u.Links)
		json.Unmarshal(skillsXP, &u.Skills)
		json.Unmarshal(monitorCourseIDs, &u.MonitorCourseIDs)
		json.Unmarshal(achievements, &u.Achievements)
		json.Unmarshal(unlockedItems, &u.UnlockedItems)
		json.Unmarshal(equippedBadges, &u.EquippedBadges)
		users = append(users, u)
	}
	return users
}

func (r *PostgresRepository) CreatePayment(payment domain.PaymentEvent) error {
	payload, _ := json.Marshal(payment.ProviderPayload)
	_, err := r.db.Exec(`
		INSERT INTO payment_events (id, user_id, plan, amount_cop, status, idempotency_key, provider, provider_reference, provider_payload, confirmed_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		payment.ID, payment.UserID, payment.Plan, payment.AmountCOP, payment.Status, payment.IdempotencyKey,
		payment.Provider, payment.ProviderReference, payload, payment.ConfirmedAt, payment.CreatedAt,
	)
	return err
}

func (r *PostgresRepository) GetPaymentByKey(idempotencyKey string) (domain.PaymentEvent, bool) {
	row := r.db.QueryRow(`
		SELECT id, user_id, plan, amount_cop, status, idempotency_key, provider, provider_reference, provider_payload, confirmed_at, created_at
		FROM payment_events WHERE idempotency_key = $1`, idempotencyKey)
	e := scanPaymentEventFromRow(row)
	if e.ID == "" {
		return e, false
	}
	return e, true
}

func (r *PostgresRepository) GetPayment(id string) (domain.PaymentEvent, bool) {
	row := r.db.QueryRow(`
		SELECT id, user_id, plan, amount_cop, status, idempotency_key, provider, provider_reference, provider_payload, confirmed_at, created_at
		FROM payment_events WHERE id = $1`, id)
	e := scanPaymentEventFromRow(row)
	if e.ID == "" {
		return e, false
	}
	return e, true
}

func (r *PostgresRepository) UpdatePaymentStatus(id string, status domain.PaymentStatus, providerRef string) error {
	_, err := r.db.Exec(`
		UPDATE payment_events SET status = $1, provider_reference = $2, confirmed_at = $3 WHERE id = $4`,
		status, providerRef, time.Now(), id)
	return err
}

func (r *PostgresRepository) SetIdempotencyResult(key string, resultJSON string, ttl time.Duration) {
	r.redis.Set(context.Background(), "idempotency:"+key, resultJSON, ttl)
}

func (r *PostgresRepository) GetIdempotencyResult(key string) (string, bool) {
	val, err := r.redis.Get(context.Background(), "idempotency:"+key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

type paymentEventScanner interface {
	Scan(dest ...interface{}) error
}

func scanPaymentEventFromRow(row *sql.Row) domain.PaymentEvent {
	var e domain.PaymentEvent
	var providerPayload []byte
	var confirmedAt sql.NullTime
	err := row.Scan(&e.ID, &e.UserID, &e.Plan, &e.AmountCOP, &e.Status, &e.IdempotencyKey, &e.Provider, &e.ProviderReference, &providerPayload, &confirmedAt, &e.CreatedAt)
	if err != nil {
		return domain.PaymentEvent{}
	}
	if confirmedAt.Valid {
		e.ConfirmedAt = &confirmedAt.Time
	}
	if len(providerPayload) > 0 {
		json.Unmarshal(providerPayload, &e.ProviderPayload)
	}
	if e.ProviderPayload == nil {
		e.ProviderPayload = make(map[string]any)
	}
	return e
}

// --- Refund Tracking (Redis-backed) ---

func (r *PostgresRepository) IncrRefundCount(userID string) (int, error) {
	ctx := context.Background()
	key := "refund_count:" + userID
	count, err := r.redis.Incr(ctx, key).Result()
	if err != nil {
		return 0, err
	}
	// Set TTL on first increment
	if count == 1 {
		r.redis.Expire(ctx, key, 90*24*time.Hour)
	}
	return int(count), nil
}

func (r *PostgresRepository) GetRefundCount(userID string) (int, error) {
	ctx := context.Background()
	key := "refund_count:" + userID
	count, err := r.redis.Get(ctx, key).Int()
	if err != nil {
		return 0, nil // key doesn't exist = 0
	}
	return count, nil
}

func (r *PostgresRepository) SetRefundLock(paymentID string) bool {
	ctx := context.Background()
	key := "refund_lock:" + paymentID
	ok, err := r.redis.SetNX(ctx, key, "1", 30*24*time.Hour).Result()
	return ok && err == nil
}

func (r *PostgresRepository) HasRefundLock(paymentID string) bool {
	ctx := context.Background()
	key := "refund_lock:" + paymentID
	exists, err := r.redis.Exists(ctx, key).Result()
	return exists > 0 && err == nil
}

func (r *PostgresRepository) SetRefundEligibilityCache(paymentID string, resultJSON string, ttl time.Duration) {
	r.redis.Set(context.Background(), "refund_eligibility:"+paymentID, resultJSON, ttl)
}

func (r *PostgresRepository) GetRefundEligibilityCache(paymentID string) (string, bool) {
	val, err := r.redis.Get(context.Background(), "refund_eligibility:"+paymentID).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

func scanPaymentEvent(rows *sql.Rows) domain.PaymentEvent {
	var e domain.PaymentEvent
	var providerPayload []byte
	var confirmedAt sql.NullTime
	err := rows.Scan(&e.ID, &e.UserID, &e.Plan, &e.AmountCOP, &e.Status, &e.IdempotencyKey, &e.Provider, &e.ProviderReference, &providerPayload, &confirmedAt, &e.CreatedAt)
	if err != nil {
		return domain.PaymentEvent{}
	}
	if confirmedAt.Valid {
		e.ConfirmedAt = &confirmedAt.Time
	}
	if len(providerPayload) > 0 {
		json.Unmarshal(providerPayload, &e.ProviderPayload)
	}
	if e.ProviderPayload == nil {
		e.ProviderPayload = make(map[string]any)
	}
	return e
}
