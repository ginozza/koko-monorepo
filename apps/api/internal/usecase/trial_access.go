package usecase

import (
	"errors"
	"sort"

	"koko/api/internal/domain"
)

var ErrPaymentRequired = errors.New("paid plans require confirmed payment")

// Stable published course ID, verified against the production catalog.
const TrialCourseID = "c-os-fundamentals-2026"

func IsTrialLearner(user domain.User) bool {
	return user.Plan == domain.PlanFreeTrial && user.Role != domain.RoleAdmin && user.Role != domain.RoleInstructor
}

// TrialClass is the complete first class, represented by a module in the API.
func (s *PlatformService) TrialClass() (domain.Module, bool) {
	course, exists := s.repo.GetGuidedCourse(TrialCourseID)
	if !exists {
		return domain.Module{}, false
	}
	modules := make([]domain.Module, 0, len(course.ModuleIDs))
	for _, id := range course.ModuleIDs {
		module, exists := s.repo.GetModule(id)
		if !exists {
			return domain.Module{}, false
		}
		modules = append(modules, module)
	}
	sort.SliceStable(modules, func(i, j int) bool { return modules[i].Order < modules[j].Order })
	if len(modules) == 0 || modules[0].GuidedCourseID != TrialCourseID {
		return domain.Module{}, false
	}
	return modules[0], true
}

func (s *PlatformService) TrialLessonAllowed(lessonID string) bool {
	lesson, ok := s.repo.GetLesson(lessonID)
	if !ok {
		return false
	}
	module, ok := s.TrialClass()
	if !ok || lesson.ModuleID != module.ID {
		return false
	}
	for _, id := range module.LessonIDs {
		if id == lessonID { return true }
	}
	return false
}

func (s *PlatformService) TrialContentAllowed(contentID string) bool {
	content, ok := s.repo.GetContent(contentID)
	if !ok {
		return false
	}
	if !s.TrialLessonAllowed(content.LessonID) { return false }
	lesson, _ := s.repo.GetLesson(content.LessonID)
	for _, id := range lesson.ContentIDs {
		if id == contentID { return true }
	}
	return false
}

func (s *PlatformService) TrialProgressAllowed(courseID string, req CourseProgressUpsertRequest) bool {
	if courseID != TrialCourseID || req.ClassIndex != 0 || req.PageIndex < 0 || req.Completed {
		return false
	}
	module, ok := s.TrialClass()
	if !ok { return false }
	activities := []string{}
	allowed := map[string]bool{}
	for _, lessonID := range module.LessonIDs {
		lesson, ok := s.repo.GetLesson(lessonID)
		if !ok || lesson.ModuleID != module.ID { return false }
		if lesson.VideoURL != "" { activities = append(activities, "video-"+lesson.ID) }
		activities = append(activities, lesson.ContentIDs...)
	}
	if req.PageIndex >= len(activities) { return false }
	for _, id := range activities { allowed[id] = true }
	for id := range req.ActivityScores {
		if !allowed[id] { return false }
	}
	if req.ViewMode == "exam" {
		content, ok := s.repo.GetContent(activities[req.PageIndex])
		return ok && content.Type == domain.ContentExam
	}
	return req.ViewMode == "" || req.ViewMode == "page"
}
