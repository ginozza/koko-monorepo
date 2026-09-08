package repository

// Delete account-owned records in dependency order in the same transaction as
// the user. Existing ON DELETE actions handle subscriptions, transactions,
// invitations, Lab unlocks and legal acceptances. Audit history is retained.
var hardDeleteUserStatements = []string{
	`DELETE FROM community_reports WHERE reporter_id = $1
	 OR post_id IN (SELECT id FROM community_posts WHERE author_id = $1)
	 OR reply_id IN (SELECT id FROM community_replies WHERE author_id = $1)`,
	`DELETE FROM community_replies WHERE author_id = $1 OR post_id IN (SELECT id FROM community_posts WHERE author_id = $1)`,
	`DELETE FROM community_posts WHERE author_id = $1`,
	`DELETE FROM course_reviews WHERE user_id = $1`,
	`DELETE FROM course_progress WHERE user_id = $1`,
	`DELETE FROM course_enrollments WHERE user_id = $1`,
	`DELETE FROM user_progress WHERE user_id = $1`,
	`DELETE FROM session_poll_votes WHERE user_id = $1`,
	`DELETE FROM mentoring_bookings WHERE user_id = $1 OR session_id IN (SELECT id FROM mentoring_sessions WHERE monitor_id = $1)`,
	`DELETE FROM mentoring_payment_holds WHERE session_id IN (SELECT id FROM mentoring_sessions WHERE monitor_id=$1)`,
	`DELETE FROM mentoring_sessions WHERE monitor_id = $1`,
	`DELETE FROM content_proposals WHERE author_id = $1`,
	`DELETE FROM ob_assertions WHERE user_id = $1`,
}
