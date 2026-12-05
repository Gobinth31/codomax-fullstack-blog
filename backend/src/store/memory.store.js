const STARTER_BLOGS = [
  {
    id: "starter-1",
    title: "Building Accessible Layouts with Semantic HTML5",
    category: "Frontend",
    author: "Alex Rivera",
    date: "2026-11-28",
    excerpt: "Learn how landmarks, headings, and native elements improve screen reader navigation and SEO without adding extra JavaScript.",
    content: "Semantic HTML5 gives assistive technologies a clear document outline. Using header, nav, main, section, article, and footer elements ensures screen readers and search engines understand page structure natively.",
  },
  {
    id: "starter-2",
    title: "Designing Clean REST APIs for Content Platforms",
    category: "Backend",
    author: "Priya Nair",
    date: "2026-11-25",
    excerpt: "Explore resource naming conventions, pagination strategies, and consistent error responses for scalable blog backends.",
    content: "Well-designed REST APIs rely on predictable resource URLs, proper HTTP status codes, and consistent JSON error envelopes so frontend clients can handle responses reliably.",
  },
  {
    id: "starter-3",
    title: "Structuring Feature Branches for Solo and Team Workflows",
    category: "DevOps",
    author: "Jordan Lee",
    date: "2026-11-20",
    excerpt: "A straightforward Git branching workflow to keep main deployable while iterating cleanly across frontend and backend modules.",
    content: "Keeping feature modules isolated on dedicated branches while merging tested milestones into main keeps releases clean and simplifies rollbacks.",
  },
];

function createMemoryStore({ seedBlogs = true } = {}) {
  return {
    usersByEmail: new Map(),
    usersById: new Map(),
    blogs: seedBlogs ? STARTER_BLOGS.map((blog) => ({
      ...blog,
      createdAt: blog.date + "T00:00:00.000Z",
    })) : [],
  };
}

module.exports = { createMemoryStore };
