import '../styles/quiz.css';

export type QuizQuestion = {
  id: number;
  title: string;
  prompt: string;
  options: { label: string; value: number; note?: string }[];
};

type QuestionCardProps = {
  question: QuizQuestion;
  selectedValue: number | null;
  onSelect: (value: number) => void;
};

export function QuestionCard({ question, selectedValue, onSelect }: QuestionCardProps) {
  return (
    <div className="question-card">
      <div className="question-head">
        <span className="pill">Q{question.id}</span>
        <div>
          <p className="question-title">{question.title}</p>
          <p className="question-prompt">{question.prompt}</p>
        </div>
      </div>
      <div className="options-grid">
        {question.options.map((option) => {
          const isSelected = selectedValue === option.value;
          return (
            <button
              key={option.value}
              type="button"
              className={`option-tile ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelect(option.value)}
            >
              <span className="option-value">{option.value}</span>
              <div>
                <div className="option-label">{option.label}</div>
                {option.note ? <div className="option-note">{option.note}</div> : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
