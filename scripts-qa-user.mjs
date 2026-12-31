const url = "https://kdtirywuproddycclbut.supabase.co";
const anon =
  "sb_publishable_3cTTeKPC5CMsPJRcVjVCBw_RhrEtiJu";
const email = process.argv[2];
const password = process.argv[3];

const res = await fetch(`${url}/auth/v1/signup`, {
  method: "POST",
  headers: { apikey: anon, "Content-Type": "application/json" },
  body: JSON.stringify({
    email,
    password,
    data: { first_name: "Mobile", last_name: "Review" },
  }),
});
const json = await res.json();
console.log(res.status, JSON.stringify({ id: json.id, email: json.email, msg: json.msg || json.error_description || json.message }));
