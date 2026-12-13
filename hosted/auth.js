const enc = new TextEncoder();
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const sha = async (value) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
async function derive(password, salt) {
  const raw = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: enc.encode(salt),
        iterations: 100000,
      },
      raw,
      256,
    ),
  );
}
function session(token, guest) {
  return reply({ guest }, 200, {
    "Set-Cookie":
      "__Host-sj=" +
      token +
      "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600",
  });
}
async function authenticate(op, req, sql, now) {
  let bucket = await sha(
    (req.headers.get("cf-connecting-ip") || "shared") + Math.floor(now / 60000),
  );
  await sql("DELETE FROM throttle WHERE until_ms<?", now).run();
  let count = await sql(
    "INSERT INTO throttle VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n",
    bucket,
    now + 60000,
  ).first();
  if (count.n > 15) return reply({ error: "Please wait a minute" }, 429);
  await sql(
    "DELETE FROM studio_guest WHERE expires<? AND expires>0",
    now,
  ).run();
  let token = uid(),
    sid = await sha(token);
  let state = {
    name: "Guest",
    guest: true,
    docs: [],
    jobs: [],
    usage: [],
    uptime: [],
    cool: {},
    times: [],
  };
  if (op === "guest") {
    let result = await sql(
      "INSERT INTO studio_guest SELECT ?,?,0,? WHERE (SELECT COUNT(*) FROM studio_guest WHERE expires>0)<250",
      sid,
      now + 3600000,
      JSON.stringify(state),
    ).run();
    check(result.meta.changes, "Sandbox capacity reached");
    return session(token, true);
  }
  const { name, password } = await req.json();
  check(
    typeof name === "string" &&
      /^[A-Za-z0-9_-]{3,32}$/.test(name) &&
      typeof password === "string" &&
      password.length >= 10 &&
      password.length <= 128,
    "Use a 3–32 character username and 10–128 character password",
  );
  const account = await sql("SELECT * FROM members WHERE name=?", name).first();
  const salt = account?.salt || uid(),
    digest = await derive(password, salt);
  if (op === "register") {
    check(!account, "Choose another username");
    const owner = "account-" + uid();
    let added = await sql(
      "INSERT INTO members SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM members)<500",
      name,
      salt,
      digest,
      owner,
      sid,
      now + 3600000,
    ).run();
    check(added.meta.changes, "Account capacity reached");
    await sql(
      "INSERT INTO studio_guest VALUES(?,0,0,?)",
      owner,
      JSON.stringify({ ...state, name, guest: false }),
    ).run();
  } else {
    check(account && account.digest === digest, "Login failed");
    await sql(
      "UPDATE members SET token=?,until_ms=? WHERE name=?",
      sid,
      now + 3600000,
      name,
    ).run();
  }
  return session(token, false);
}
