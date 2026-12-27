import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ResponseCharts } from "@/components/shelf/ResponseCharts";
it("shows the privacy holding message when no public summary is released", () => {
 render(<ResponseCharts summary={null}/>);
 expect(screen.getByText(/graphs will appear after 10 readers/)).toBeTruthy();
});
it("shows counts and rupee ranges without individual written answers", () => {
 render(<ResponseCharts summary={{ total: 10, books: { '3_5': 6 }, sources: {}, genres: {}, pickup: {}, fee: { upto50: 5 }, feeMedian: 40, depositMedian: 200 }}/>);
 expect(screen.getByText('6 · 60%')).toBeTruthy();
 expect(screen.getByText('₹21–50')).toBeTruthy();
 expect(screen.getByText('5 · 50%')).toBeTruthy();
 expect(screen.getByText('₹40')).toBeTruthy();
});
