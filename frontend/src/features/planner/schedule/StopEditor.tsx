import type { Plan, PlannerPlace } from '../../../api/plans';
import type { PlacePreview } from '../../../api/places';
import TimeField from './TimeField';
import { memberLabel, useBudget } from '../budget';
import { formatMoney } from '../review/SpendingReview';

type Stop = Plan['days'][number]['stops'][number];
interface Props {
  stop: Stop;
  index: number;
  places: PlacePreview[];
  details: Record<string, PlannerPlace>;
  memberRefs: string[];
  onChange: (stop: Stop) => void;
  onRemove: () => void;
}

export default function StopEditor({
  stop,
  index,
  places,
  details,
  memberRefs,
  onChange,
  onRemove,
}: Props) {
  const place = details[stop.placeId];
  const selfMemberRef = useBudget()?.selfMemberRef;
  function updateItem(
    itemIndex: number,
    patch: Partial<Stop['items'][number]>,
  ) {
    onChange({
      ...stop,
      items: stop.items.map((item, current) =>
        current === itemIndex ? { ...item, ...patch } : item,
      ),
    });
  }
  return (
    <fieldset className="stop-editor">
      <legend>Điểm dừng {index + 1}</legend>
      <div className="planner-fields">
        <label>
          Địa điểm
          <select
            required
            value={stop.placeId}
            onChange={(event) =>
              onChange({ ...stop, placeId: event.target.value, items: [] })
            }
          >
            <option value="">Chọn địa điểm</option>
            {stop.placeId &&
              !places.some((entry) => entry.id === stop.placeId) && (
                <option value={stop.placeId} disabled>
                  Địa điểm không còn trong danh sách đã chọn
                </option>
              )}
            {places.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <TimeField
          label="Giờ đến"
          value={stop.startMinute}
          onChange={(value) => onChange({ ...stop, startMinute: value })}
        />
        <TimeField
          label="Giờ rời đi"
          value={stop.endMinute}
          end
          onChange={(value) => onChange({ ...stop, endMinute: value })}
        />
      </div>
      {place && (
        <p>
          Mỗi thành viên chọn ít nhất một món; vé vào cửa là món “Vé” trong danh
          sách (giá niêm yết: {formatMoney(place.ticketPriceVnd)} / người).
        </p>
      )}
      {stop.items.map((item, itemIndex) => (
        <div className="planner-item" key={itemIndex}>
          <label>
            Món / dịch vụ
            <select
              required
              value={item.itemId}
              onChange={(event) =>
                updateItem(itemIndex, { itemId: event.target.value })
              }
            >
              {!place?.menu.some((entry) => entry.id === item.itemId) && (
                <option value={item.itemId}>
                  Món chưa có trong thực đơn hiện tại
                </option>
              )}
              {place?.menu.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} · {formatMoney(entry.priceVnd)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Thành viên
            <select
              required
              value={item.memberRef}
              onChange={(event) =>
                updateItem(itemIndex, { memberRef: event.target.value })
              }
            >
              {!memberRefs.includes(item.memberRef) && (
                <option value={item.memberRef}>
                  Thành viên không còn trong nhóm
                </option>
              )}
              {memberRefs.map((ref) => (
                <option key={ref} value={ref}>
                  {memberLabel(ref, memberRefs, selfMemberRef)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Số lượng
            <input
              required
              type="number"
              min="1"
              step="1"
              value={item.quantity}
              onChange={(event) =>
                updateItem(itemIndex, { quantity: Number(event.target.value) })
              }
            />
          </label>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...stop,
                items: stop.items.filter((_, current) => current !== itemIndex),
              })
            }
          >
            Xóa món
          </button>
        </div>
      ))}
      <div className="planner-actions">
        <button
          type="button"
          disabled={!place?.menu.length || !memberRefs.length}
          onClick={() =>
            onChange({
              ...stop,
              items: [
                ...stop.items,
                {
                  itemId: place.menu[0].id,
                  memberRef: memberRefs[0],
                  quantity: 1,
                },
              ],
            })
          }
        >
          Thêm món / dịch vụ
        </button>
        <button type="button" onClick={onRemove}>
          Xóa điểm dừng
        </button>
      </div>
    </fieldset>
  );
}
