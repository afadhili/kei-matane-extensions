import os, subprocess, unittest
from pathlib import Path

class ResolveTests(unittest.TestCase):
    sha='d'*40
    def run_resolver(self, curl, git='return 1', pin=''):
        code='source scripts/resolve.sh\ncurl() { '+curl+'; }\ngit() { '+git+'; }\nresolve_revision extensions-source main "$TEST_PIN"'
        return subprocess.run(['bash','-euo','pipefail','-c',code],text=True,capture_output=True,
            cwd=Path(__file__).resolve().parents[1],env={**os.environ,'TEST_PIN':pin,'GH_TOKEN':'dummy'})
    def test_pinned(self):
        self.assertEqual(self.run_resolver('return 1',pin=self.sha).stdout.strip(),self.sha)
        self.assertNotEqual(self.run_resolver('return 1',pin='invalid').returncode,0)
    def test_api(self):
        for body in [self.sha,'{"sha":"'+self.sha+'"}']:
            self.assertEqual(self.run_resolver("echo '"+body+"'").stdout.strip(),self.sha)
    def test_failed_request_falls_back_to_git(self):
        for cmd in ['return 22','echo "error"']:
            r=self.run_resolver(cmd,"printf '"+self.sha+"\\trefs/heads/main\\n'")
            self.assertEqual(r.stdout.strip(),self.sha)
            self.assertNotIn('Traceback',r.stderr)
    def test_both_failed(self):
        self.assertNotEqual(self.run_resolver('return 22').returncode,0)
