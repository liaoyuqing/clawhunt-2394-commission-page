import { Navigate, Route, Routes } from "react-router-dom";
import Mine from "./pages/commission/Mine";
import Detail from "./pages/commission/Detail";

/**
 * 路由表。需求只给了两条入口：
 *   /commission/mine         业务员视角的「我的提成」页
 *   /commission/mine/:id     单笔提成计算过程详情页
 * 详情页之外的路径统一跳回列表页。
 */
export default function App() {
  return (
    <Routes>
      <Route path="/commission/mine" element={<Mine />} />
      <Route path="/commission/mine/:id" element={<Detail />} />
      <Route path="*" element={<Navigate to="/commission/mine" replace />} />
    </Routes>
  );
}
