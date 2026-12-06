const { randomUUID } = require("node:crypto");

function makeProvider() {
  const users = new Map();
  const profiles = new Map();
  const access = new Map();
  const refresh = new Map();
  const posts = new Map();

  function issue(user) {
    const session = { access_token: randomUUID(), refresh_token: randomUUID(), expires_in: 3600 };
    access.set(session.access_token, { user, refreshToken: session.refresh_token });
    refresh.set(session.refresh_token, user);
    return { data: { user, session } };
  }

  function auth() {
    return {
      async signUp({ email, password, options }) {
        if (users.has(email)) return { error: { status: 422, code: "user_already_exists" } };
        const user = { id: randomUUID(), email };
        const timestamp = new Date().toISOString();
        users.set(email, { user, password });
        profiles.set(user.id, { id: user.id, full_name: options.data.full_name, biography: "",
          created_at: timestamp, updated_at: timestamp });
        return { data: { user } };
      },
      async signInWithPassword({ email, password }) {
        const entry = users.get(email);
        return entry?.password === password ? issue(entry.user) : { error: { status: 400 } };
      },
      async getUser(token) {
        return { data: { user: access.get(token)?.user } };
      },
      async refreshSession({ refresh_token }) {
        const user = refresh.get(refresh_token);
        if (!user) return { error: { status: 400 } };
        refresh.delete(refresh_token);
        return issue(user);
      },
      async verifyOtp({ token_hash }) {
        return token_hash === "valid-test-confirmation-token" ? {} : { error: { status: 400 } };
      },
      admin: {
        async signOut(token) {
          refresh.delete(access.get(token)?.refreshToken);
          access.delete(token);
          return {};
        },
      },
    };
  }

  function db(token) {
    const viewer = access.get(token)?.user.id;
    function query(type, filters = {}) {
      const collection = type === "blogs" ? posts : profiles;
      const conditions = [];
      let mode = "select";
      let payload;
      let single = false;
      let start = 0;
      let end = Infinity;

      async function execute() {
        if (mode === "insert") {
          if (!viewer || payload.author_id !== viewer) return { error: { code: "42501" } };
          const timestamp = new Date().toISOString();
          const row = { ...payload, id: randomUUID(), author_name: profiles.get(viewer).full_name,
            created_at: timestamp, updated_at: timestamp };
          collection.set(row.id, row);
          return { data: row };
        }

        let rows = [...collection.values()].filter((row) => conditions.every(([key, value]) => row[key] === value));
        if (type === "profiles") rows = rows.filter(({ id }) => id === viewer);
        if (filters.category_filter) rows = rows.filter(({ category }) => category === filters.category_filter);
        if (filters.search_text) {
          const search = filters.search_text.toLowerCase();
          rows = rows.filter(({ title, excerpt }) => (title + " " + excerpt).toLowerCase().includes(search));
        }
        if (mode !== "select") {
          rows = rows.filter((row) => (type === "blogs" ? row.author_id : row.id) === viewer);
          for (const row of rows) {
            if (mode === "delete") collection.delete(row.id);
            else Object.assign(row, payload);
          }
        }
        const data = single ? rows[0] || null : rows.slice(start, end);
        return { data };
      }

      const builder = {
        select: () => builder,
        eq(key, value) { conditions.push([key, value]); return builder; },
        insert(value) { mode = "insert"; payload = value; return builder; },
        update(value) { mode = "update"; payload = value; return builder; },
        delete() { mode = "delete"; return builder; },
        single() { single = true; return builder; },
        maybeSingle() { single = true; return builder; },
        limit(count) { end = count; return builder; },
        order: () => builder,
        range(from, to) { start = from; end = to + 1; return builder; },
        then(resolve, reject) { return execute().then(resolve, reject); },
      };
      return builder;
    }
    return { from: query, rpc: (name, filters) => query("blogs", filters) };
  }

  return { auth, db, expireAccess: () => access.clear() };
}

module.exports = { makeProvider };
