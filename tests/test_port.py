import sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from port import detect,strip_comments
class CompilerTests(unittest.TestCase):
    def detect(self,body,theme='MangaThemesia'):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);(p/'src').mkdir()
            module='mangathemesia' if theme=='MangaThemesia' else 'madara'
            (p/'src/A.kt').write_text('import eu.kanade.tachiyomi.multisrc.'+module+'.'+theme+'\nabstract class A : '+theme+'() '+body)
            return detect(p,{'theme':module})
    def test_empty(self): self.assertEqual(self.detect('')[0],'MangaThemesia')
    def test_path(self): self.assertEqual(self.detect('{\n override val mangaUrlDirectory = "/series"\n}')[1]['listPath'],'/series/')
    def test_chapter_mode(self): self.assertEqual(self.detect('{\n override val chapterMode = ChapterMode.AdminAjax\n}','Madara')[1]['chapterMode'],'AdminAjax')
    def test_rate(self): self.assertEqual(self.detect('{\n override fun OkHttpClient.Builder.configureClient() = rateLimit(3, 2.seconds)\n}')[2],{'requests':3,'perMs':2000})
    def test_unknown_rejected(self):
        with self.assertRaises(ValueError):self.detect('{\n override fun getPageList() = customMethod()\n}')
    def test_interface_rejected(self):
        with self.assertRaises(ValueError):self.detect(', SomeInterface {}')
    def test_comments_preserve_url(self): self.assertEqual(strip_comments('name = "https://example.com" // comment'),'name = "https://example.com" ')
if __name__=='__main__':unittest.main()
