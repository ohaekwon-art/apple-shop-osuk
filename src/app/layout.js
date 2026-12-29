import '../index.css';

export const metadata = {
  title: '반딧불 숲속농장 | 청정 무주 산지 직송 사과',
  description: '향기롭고 단맛이 좋은 감홍사과, 반딧불이의 고장 청정 무주에서 자란 사과를 만나보세요.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
