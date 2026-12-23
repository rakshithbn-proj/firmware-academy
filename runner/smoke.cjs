// Sandbox smoke test, piped into a running runner container: `docker exec -i runner node - < runner/smoke.cjs`.
// Checks that a correct program passes and that fork, network and memory abuse are contained.
const token = process.env.RUNNER_TOKEN;
const H = { "content-type": "application/json", authorization: `Bearer ${token}` };
const post = (b) => fetch("http://127.0.0.1:8080/run", { method: "POST", headers: H, body: JSON.stringify(b) }).then((r) => r.json());
const main = (call) => `#include <stdio.h>\nint probe(void);\nint main(void){printf("result=%d\\n",${call});return 0;}`;

(async () => {
  const checks = [];
  const ok = await post({
    code: "int add(int a,int b){return a+b;}",
    tests: '#include <stdio.h>\nint add(int,int);\nint main(void){printf("ok %d\\n", add(2,2)==4);printf("PASS add\\n");return 0;}',
  });
  checks.push(["correct program passes", ok.status === "passed" && ok.output.includes("ok 1")]);
  const cpp = await post({
    language: "cpp",
    code: "template <typename T> constexpr T twice(T v) { return v + v; }",
    tests: '#include <cstdio>\n#include "solution.hpp"\nint main(){std::printf(twice(2)==4 ? "PASS cpp\\n" : "FAIL cpp\\n");}',
  });
  checks.push(["C++20 program passes", cpp.status === "passed"]);
  const fork = await post({ code: "#include <unistd.h>\nint probe(void){return fork() < 0 ? -1 : 1;}", tests: main("probe()") });
  checks.push(["fork() is refused", fork.output.includes("result=-1")]);
  const net = await post({
    code: '#include <sys/socket.h>\n#include <netinet/in.h>\n#include <arpa/inet.h>\nint probe(void){int s=socket(AF_INET,SOCK_STREAM,0);struct sockaddr_in a={0};a.sin_family=AF_INET;a.sin_port=htons(80);inet_pton(AF_INET,"1.1.1.1",&a.sin_addr);return connect(s,(struct sockaddr*)&a,sizeof a);}',
    tests: main("probe()"),
  });
  checks.push(["no network egress", net.output.includes("result=-1")]);
  const mem = await post({ code: "#include <stdlib.h>\nint probe(void){return malloc(200u<<20) ? 1 : -1;}", tests: main("probe()") });
  checks.push(["200 MB allocation refused", mem.output.includes("result=-1")]);
  const loop = await post({ code: "int probe(void){for(;;);}", tests: main("probe()") });
  checks.push(["infinite loop times out", loop.status === "timeout"]);
  const wr = await post({ code: '#include <stdio.h>\nint probe(void){return fopen("/runner/x","w") ? 1 : -1;}', tests: main("probe()") });
  checks.push(["root filesystem is read-only", wr.output.includes("result=-1")]);
  for (const [name, pass] of checks) console.log(`${pass ? "PASS" : "FAIL"} ${name}`);
  process.exit(checks.every(([, p]) => p) ? 0 : 1);
})();
