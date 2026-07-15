import React, { useState, useEffect, useCallback } from 'react';

const CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQyUqzdBpxKqAkXqrBCqfE1EPMDPfrlm79BTaBXtgdYziXIYSMHCUgwsBJYL9QDLVIm8StuTwB9amP_/pub?gid=0&single=true&output=csv';
const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

export default function App() {
  const [wordBank, setWordBank] = useState([]);
  const [todayWords, setTodayWords] = useState([]);
  const [mode, setMode] = useState('intro'); // intro, quiz, result
  const [quizWords, setQuizWords] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [wrongWords, setWrongWords] = useState([]);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [passCount, setPassCount] = useState(0);
  const [masters, setMasters] = useState([]);
  const [timerEndTimestamp, setTimerEndTimestamp] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [playerName, setPlayerName] = useState("");
  const [currentOptions, setCurrentOptions] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await fetch(CSV_URL);
      const csvText = await response.text();
      const rows = csvText.split('\n').slice(1);
      
      const parsed = rows.map(row => {
        const [word, meaning] = row.split(',');
        return { en: word?.trim(), ko: meaning?.trim() };
      }).filter(item => item.en && item.ko);

      const uniqueWords = Array.from(new Map(parsed.map(item => [item.en.toLowerCase(), item])).values());
      setWordBank(uniqueWords);
      
      const storedWords = localStorage.getItem('kioskTodayWords');
      if (storedWords) {
        setTodayWords(JSON.parse(storedWords));
      } else {
        refreshDailyWords(uniqueWords);
      }
    } catch (e) {
      console.error("CSV 로드 실패", e);
    }
  }, []);

  const refreshDailyWords = (bank) => {
    const shuffled = [...bank].sort(() => Math.random() - 0.5);
    const newWords = shuffled.slice(0, 11);
    setTodayWords(newWords);
    localStorage.setItem('kioskTodayWords', JSON.stringify(newWords));
  };

  useEffect(() => {
    const storedEndTime = localStorage.getItem('kioskTimerEnd');
    if (!storedEndTime || Date.now() >= parseInt(storedEndTime, 10)) {
      performFullReset();
    } else {
      setTimerEndTimestamp(parseInt(storedEndTime, 10));
      setPassCount(parseInt(localStorage.getItem('kioskPassCount') || '0', 10));
      setMasters(JSON.parse(localStorage.getItem('kioskMasters') || '[]'));
      fetchData();
    }
  }, [fetchData]);

  useEffect(() => {
    if (!timerEndTimestamp) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((timerEndTimestamp - Date.now()) / 1000));
      if (remaining <= 0) performFullReset();
      else setTimeLeft(remaining);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerEndTimestamp]);

  const performFullReset = () => {
    const newEndTime = Date.now() + TWENTY_FOUR_HOURS;
    localStorage.setItem('kioskTimerEnd', newEndTime.toString());
    localStorage.setItem('kioskPassCount', '0');
    localStorage.setItem('kioskMasters', JSON.stringify([]));
    localStorage.removeItem('kioskTodayWords');
    
    setTimerEndTimestamp(newEndTime);
    setPassCount(0);
    setMasters([]);
    fetchData();
    setMode('intro');
  };

  const generateOptions = (correctWord) => {
    const pool = wordBank.filter(w => w.en !== correctWord.en);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 2);
    return [correctWord, ...shuffled].sort(() => Math.random() - 0.5);
  };

  const startQuiz = () => {
    const shuffled = [...todayWords].sort(() => Math.random() - 0.5);
    setQuizWords(shuffled);
    setCurrentIndex(0);
    setScore(0);
    setWrongWords([]);
    setCurrentOptions(generateOptions(shuffled[0]));
    setIsReviewMode(false);
    setMode('quiz');
  };

  const handleOptionClick = (selectedWord) => {
    if (feedback) return;
    const correctWord = quizWords[currentIndex];
    const isCorrect = selectedWord.en === correctWord.en;
    
    setSelectedOption(selectedWord);
    setFeedback(isCorrect ? 'correct' : 'wrong');
    
    if (isCorrect) setScore(prev => prev + 1);
    else setWrongWords(prev => [...prev, correctWord]);

    setTimeout(() => {
      setFeedback(null);
      setSelectedOption(null);
      if (currentIndex + 1 < quizWords.length) {
        const nextIndex = currentIndex + 1;
        setCurrentIndex(nextIndex);
        setCurrentOptions(generateOptions(quizWords[nextIndex]));
      } else {
        setMode('result');
        if (score + (isCorrect ? 1 : 0) === 11 && !isReviewMode) {
          const newPassCount = parseInt(localStorage.getItem('kioskPassCount') || '0', 10) + 1;
          setPassCount(newPassCount);
          localStorage.setItem('kioskPassCount', newPassCount.toString());
        }
      }
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center py-4 px-4 font-sans text-slate-800">
      <div className="max-w-2xl w-full bg-slate-900 rounded-t-2xl flex items-center h-12 shadow-md overflow-hidden relative border-b-4 border-slate-800">
        <div className="absolute whitespace-nowrap animate-marquee flex items-center h-full text-yellow-300 font-bold text-sm sm:text-base">
          {masters.length > 0 ? masters.map((m, i) => <span key={i} className="mx-8">🌟 마스터: <span className="text-white">{m}</span></span>) : <span className="mx-8 text-slate-400">명예의 전당을 채워보세요!</span>}
        </div>
      </div>

      <div className="max-w-2xl w-full bg-white rounded-b-2xl shadow-xl overflow-hidden mb-8 relative">
        {(mode === 'quiz' || mode === 'result') && (
          <button onClick={() => setMode('intro')} className="absolute top-4 right-4 bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1 rounded-full text-xs font-bold z-10 transition">🏠 홈으로</button>
        )}

        <div className="bg-indigo-600 p-8 text-center text-white">
          <h1 className="text-3xl font-bold mb-3">🇺🇸 영단어 마스터</h1>
        </div>

        <div className="p-6">
          {mode === 'intro' && (
            <div>
              <div className="flex gap-4 mb-6">
                <div className="flex-1 bg-yellow-50 rounded-xl p-4 text-center border border-yellow-200">
                  <span className="text-sm font-bold text-yellow-800 block">오늘의 마스터</span>
                  <span className="text-3xl font-extrabold text-red-600">{passCount}</span>
                </div>
                <div className="flex-1 bg-slate-50 rounded-xl p-4 flex flex-col items-center border border-slate-200">
                  <span className="text-sm font-bold text-slate-500 mb-1">리셋까지</span>
                  <span className="text-lg font-mono font-bold text-slate-700">{Math.floor(timeLeft/3600).toString().padStart(2,'0')}:{Math.floor((timeLeft%3600)/60).toString().padStart(2,'0')}:{Math.floor(timeLeft%60).toString().padStart(2,'0')}</span>
                  <button onClick={performFullReset} className="text-[10px] text-red-500 underline mt-1">완전 초기화</button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                {todayWords.map((word, i) => (
                  <div key={i} className={`p-4 rounded-xl flex justify-between items-center ${i === 0 ? 'col-span-1 sm:col-span-2 bg-yellow-100 border-2 border-yellow-400' : 'bg-indigo-50'}`}>
                    <span className="font-bold text-indigo-700">{word.en}</span>
                    <span className="text-slate-600">{word.ko}</span>
                  </div>
                ))}
              </div>
              <button onClick={startQuiz} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl text-lg">퀴즈 시작하기</button>
            </div>
          )}

          {mode === 'quiz' && (
            <div className="max-w-md mx-auto">
              <div className="text-right mb-4 font-bold text-indigo-600">진행도: {currentIndex + 1} / 11</div>
              <div className="text-center mb-10 bg-slate-100 p-8 rounded-2xl">
                <h2 className="text-4xl font-extrabold text-slate-800">{quizWords[currentIndex]?.ko}</h2>
              </div>
              <div className="space-y-4">
                {currentOptions.map((opt, i) => {
                  const isRight = opt.en === quizWords[currentIndex].en;
                  const isSelected = opt === selectedOption;
                  let style = 'bg-white border-slate-200';
                  if(feedback){
                    if(isRight) style = 'bg-green-50 border-green-500';
                    else if(isSelected) style = 'bg-red-50 border-red-500';
                    else style = 'opacity-50';
                  }
                  return (
                    <button key={i} disabled={!!feedback} onClick={() => handleOptionClick(opt)} className={`w-full flex justify-between items-center p-5 rounded-xl border-2 font-bold text-xl ${style}`}>
                      <span>{opt.en}</span>
                      {feedback && isSelected && isRight && <span>✅</span>}
                      {feedback && isSelected && !isRight && <span>❌</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'result' && (
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-4">{score === 11 ? "✨ 퍼펙트! 마스터입니다!" : "학습 완료!"}</h2>
              <p className="text-xl mb-6">총 11개 중 <span className="font-bold text-indigo-600">{score}</span>개 정답.</p>
              {score === 11 && !isReviewMode ? (
                <div className="bg-slate-100 p-6 rounded-2xl">
                  <input maxLength={10} value={playerName} onChange={e=>setPlayerName(e.target.value)} className="w-full p-3 rounded-lg mb-2 text-center" placeholder="이름 (최대 10자)" />
                  <button onClick={()=>{setMasters([...masters, playerName].slice(-10)); localStorage.setItem('kioskMasters', JSON.stringify([...masters, playerName].slice(-10))); setMode('intro')}} className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold">등록하기</button>
                </div>
              ) : (
                <button onClick={() => setMode('intro')} className="w-full bg-slate-200 py-3 rounded-xl font-bold">메인으로</button>
              )}
            </div>
          )}
        </div>
      </div>
      <style>{`@keyframes marquee { 0% { transform: translateX(100vw); } 100% { transform: translateX(-100%); } } .animate-marquee { animation: marquee 20s linear infinite; }`}</style>
    </div>
  );
}