import type { CourseProject } from '@/models/types';

/**
 * Builds the index.html entry point for the SCORM package.
 */
export function renderPlayerHTML(project: CourseProject, _version: string): string {
  const title = (project.title || 'Course').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]!));
  // Inline the full course data so the player works even when index.html is
  // opened directly from the file:// protocol (fetch of project.json is blocked
  // by browsers in that case). The </script> sequence is escaped defensively.
  const courseJson = JSON.stringify(project).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <link rel="stylesheet" href="styles.css" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <div id="app">
    <div style="padding: 60px; text-align: center;">Loading course...</div>
  </div>
  <script>window.__COURSE__ = ${courseJson};</script>
  <script src="scorm-api.js"></script>
  <script src="course.js"></script>
</body>
</html>`;
}
