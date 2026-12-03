import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

function CircleXBadgeIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" fill="rgba(204, 41, 41, 0.9)" />
      <Path
        d="M9 9l6 6M15 9l-6 6"
        stroke="#FFFFFF"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export interface TimeSegmentValue {
  hour: number | null;
  minute: number | null;
  period: 'am' | 'pm' | null;
}

export interface TimeSegmentInputHandle {
  focus: () => void;
  blur: () => void;
}

export interface TimeSegmentInputProps {
  value: TimeSegmentValue | null;
  onChange: (val: TimeSegmentValue) => void;
  placeholder?: string; // "0:00 am" or "0:00 pm"
  label: string; // "Opening Hours" or "Closing Hours"
  error?: string;
  hourAccessibilityLabel?: string;
  minuteAccessibilityLabel?: string;
  periodAccessibilityLabel?: string;
  clearable?: boolean;
  onClear?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onComplete?: () => void;
  returnKeyType?: 'done' | 'next';
}

type ActiveSection = 'hour' | 'minute' | null;

function extractInsertedDigits(prev: string, next: string): string {
  if (!prev) return next;
  if (next.startsWith(prev)) return next.slice(prev.length);
  if (next.endsWith(prev)) return next.slice(0, next.length - prev.length);
  let i = 0;
  while (i < prev.length && i < next.length && prev[i] === next[i]) i++;
  let j = 0;
  while (
    j < prev.length - i &&
    j < next.length - i &&
    prev[prev.length - 1 - j] === next[next.length - 1 - j]
  ) {
    j++;
  }
  return next.slice(i, next.length - j) || next.slice(-1);
}

/**
 * Reusable segmented time input component for Trend Business Onboarding & Staff Schedules.
 * Uses direct, always-mounted visible numeric TextInputs for Hour and Minute plus a tappable
 * AM/PM toggle inside the Figma pill so Android Chrome (Samsung/Gboard), iOS Safari, Desktop Web,
 * and Native iOS/Android keep focus reliably without hidden-input or IME sentinel failures.
 */
export const TimeSegmentInput = forwardRef<TimeSegmentInputHandle, TimeSegmentInputProps>(
  (
    {
      value,
      onChange,
      placeholder = '0:00 am',
      label,
      error,
      hourAccessibilityLabel,
      minuteAccessibilityLabel,
      periodAccessibilityLabel,
      clearable = false,
      onClear,
      onFocus,
      onBlur,
      onComplete,
      returnKeyType = 'done',
    },
    ref
  ) => {
    const defaultPeriod: 'am' | 'pm' = placeholder.toLowerCase().includes('pm') ? 'pm' : 'am';

    const hasValidHour =
      typeof value?.hour === 'number' && !isNaN(value.hour) && value.hour >= 0 && value.hour <= 12;
    const hasValidMinute =
      typeof value?.minute === 'number' &&
      !isNaN(value.minute) &&
      value.minute >= 0 &&
      value.minute <= 59;
    const hasValidPeriod = value?.period === 'am' || value?.period === 'pm';

    const isSet = hasValidHour;

    const [activeSection, setActiveSection] = useState<ActiveSection>(null);
    const [hourText, setHourText] = useState<string>(() =>
      hasValidHour ? String(value!.hour) : ''
    );
    const [minuteText, setMinuteText] = useState<string>(() =>
      hasValidHour ? String(hasValidMinute ? value!.minute : 0).padStart(2, '0') : ''
    );
    const [localPeriod, setLocalPeriod] = useState<'am' | 'pm'>(() =>
      hasValidPeriod ? value!.period! : defaultPeriod
    );

    const hourRef = useRef<TextInput>(null);
    const minuteRef = useRef<TextInput>(null);
    const activeSectionRef = useRef<ActiveSection>(null);
    const justFocusedRef = useRef<ActiveSection>(null);
    const skipFreshFocusMinuteRef = useRef<boolean>(false);
    const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          hourRef.current?.focus();
        },
        blur: () => {
          hourRef.current?.blur();
          minuteRef.current?.blur();
        },
      }),
      []
    );

    useEffect(() => {
      return () => {
        if (blurTimerRef.current) {
          clearTimeout(blurTimerRef.current);
        }
      };
    }, []);

    // Keep displayed text synced with external value updates when not actively editing
    useEffect(() => {
      if (activeSectionRef.current !== null) return;
      setHourText(hasValidHour ? String(value!.hour) : '');
      setMinuteText(
        hasValidHour ? String(hasValidMinute ? value!.minute : 0).padStart(2, '0') : ''
      );
      if (hasValidPeriod) {
        setLocalPeriod(value!.period!);
      } else if (!hasValidHour) {
        setLocalPeriod(defaultPeriod);
      }
    }, [
      value?.hour,
      value?.minute,
      value?.period,
      hasValidHour,
      hasValidMinute,
      hasValidPeriod,
      defaultPeriod,
    ]);

    const currentPeriod: 'am' | 'pm' = hasValidPeriod ? value!.period! : localPeriod;
    const placeholderHour = placeholder.split(':')[0]?.trim() || '0';
    const placeholderMinute = '00';

    const cancelPendingBlur = useCallback(() => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    }, []);

    const handleClear = useCallback(() => {
      cancelPendingBlur();
      activeSectionRef.current = null;
      justFocusedRef.current = null;
      setActiveSection(null);
      setHourText('');
      setMinuteText('');
      setLocalPeriod(defaultPeriod);
      hourRef.current?.blur();
      minuteRef.current?.blur();
      onChange({ hour: null, minute: null, period: null });
      onClear?.();
    }, [cancelPendingBlur, defaultPeriod, onChange, onClear]);

    const handleHourFocus = useCallback(() => {
      cancelPendingBlur();
      const wasUnfocused = activeSectionRef.current === null;
      activeSectionRef.current = 'hour';
      justFocusedRef.current = 'hour';
      setActiveSection('hour');
      if (wasUnfocused) {
        onFocus?.();
      }
    }, [cancelPendingBlur, onFocus]);

    const handleMinuteFocus = useCallback(() => {
      cancelPendingBlur();
      const wasUnfocused = activeSectionRef.current === null;
      activeSectionRef.current = 'minute';
      if (skipFreshFocusMinuteRef.current) {
        skipFreshFocusMinuteRef.current = false;
        justFocusedRef.current = null;
      } else {
        justFocusedRef.current = 'minute';
      }
      setActiveSection('minute');
      if (wasUnfocused) {
        onFocus?.();
      }
    }, [cancelPendingBlur, onFocus]);

    const handleHourBlur = useCallback(() => {
      cancelPendingBlur();
      blurTimerRef.current = setTimeout(() => {
        activeSectionRef.current = null;
        justFocusedRef.current = null;
        setActiveSection(null);
        onBlur?.();
      }, 90);
    }, [cancelPendingBlur, onBlur]);

    const handleMinuteBlur = useCallback(() => {
      // Normalize single-digit or blank minute when leaving the minute field
      if (minuteText.length === 1) {
        const m = parseInt(minuteText, 10);
        if (!isNaN(m)) {
          setMinuteText(String(m).padStart(2, '0'));
          if (hasValidHour) {
            onChange({
              hour: value!.hour!,
              minute: m,
              period: currentPeriod,
            });
          }
        }
      } else if (minuteText === '' && hasValidHour) {
        setMinuteText('00');
      }

      cancelPendingBlur();
      blurTimerRef.current = setTimeout(() => {
        activeSectionRef.current = null;
        justFocusedRef.current = null;
        setActiveSection(null);
        onBlur?.();
      }, 90);
    }, [minuteText, hasValidHour, value, currentPeriod, onChange, cancelPendingBlur, onBlur]);

    const advanceToMinute = useCallback((carriedDigit: boolean) => {
      skipFreshFocusMinuteRef.current = carriedDigit;
      minuteRef.current?.focus();
    }, []);

    const setPeriodExplicit = useCallback(
      (nextPeriod: 'am' | 'pm') => {
        setLocalPeriod(nextPeriod);
        if (hasValidHour) {
          onChange({
            hour: value!.hour!,
            minute: value?.minute ?? 0,
            period: nextPeriod,
          });
        }
      },
      [hasValidHour, value, onChange]
    );

    const handleTogglePeriod = useCallback(() => {
      const nextPeriod: 'am' | 'pm' = currentPeriod === 'am' ? 'pm' : 'am';
      setPeriodExplicit(nextPeriod);
    }, [currentPeriod, setPeriodExplicit]);

    const applySingleHourDigit = useCallback(
      (d: string) => {
        const currentMin = hasValidMinute ? value!.minute! : 0;
        if (d === '0') {
          setHourText('0');
          onChange({ hour: 0, minute: currentMin, period: currentPeriod });
        } else if (d === '1') {
          setHourText('1');
          onChange({ hour: 1, minute: currentMin, period: currentPeriod });
        } else {
          const h = parseInt(d, 10);
          setHourText(String(h));
          onChange({ hour: h, minute: currentMin, period: currentPeriod });
          advanceToMinute(false);
        }
      },
      [hasValidMinute, value, currentPeriod, onChange, advanceToMinute]
    );

    const handleHourChange = useCallback(
      (rawText: string) => {
        // Hardware keyboard a/p shortcut
        if (/[aA]/.test(rawText)) {
          setPeriodExplicit('am');
        } else if (/[pP]/.test(rawText)) {
          setPeriodExplicit('pm');
        }

        const digits = rawText.replace(/\D/g, '');
        if (digits === '') {
          justFocusedRef.current = null;
          setHourText('');
          setMinuteText('');
          onChange({ hour: null, minute: null, period: null });
          return;
        }

        let effective = digits;
        if (justFocusedRef.current === 'hour' && hourText.length > 0 && digits.length > hourText.length) {
          effective = extractInsertedDigits(hourText, digits);
        } else if (digits.length > 2) {
          effective = extractInsertedDigits(hourText, digits).slice(-1);
        }
        justFocusedRef.current = null;

        if (effective.length === 1) {
          applySingleHourDigit(effective);
          return;
        }

        // Two digits entered in hour field
        const d1 = effective[0];
        const d2 = effective[1];
        const currentMin = hasValidMinute ? value!.minute! : 0;

        if (d1 === '0') {
          if (d2 >= '1' && d2 <= '9') {
            const h = parseInt(d2, 10);
            setHourText(String(h));
            onChange({ hour: h, minute: currentMin, period: currentPeriod });
            advanceToMinute(false);
          } else {
            // Reject "00", keep "0"
            setHourText('0');
          }
        } else if (d1 === '1') {
          if (d2 === '0' || d2 === '1' || d2 === '2') {
            const h = parseInt(effective, 10);
            setHourText(effective);
            onChange({ hour: h, minute: currentMin, period: currentPeriod });
            advanceToMinute(false);
          } else {
            // e.g. user typed "13" or "18" -> commit hour 1 and carry d2 into minute
            setHourText('1');
            const carriedMin = parseInt(d2, 10);
            if (d2 >= '6') {
              setMinuteText('0' + d2);
              onChange({ hour: 1, minute: carriedMin, period: currentPeriod });
              advanceToMinute(false);
            } else {
              setMinuteText(d2);
              onChange({ hour: 1, minute: carriedMin, period: currentPeriod });
              advanceToMinute(true);
            }
          }
        } else {
          // User already had 2..9 in hour and typed another digit -> replace with new digit
          applySingleHourDigit(d2);
        }
      },
      [
        hourText,
        hasValidMinute,
        value,
        currentPeriod,
        onChange,
        setPeriodExplicit,
        applySingleHourDigit,
        advanceToMinute,
      ]
    );

    const handleMinuteChange = useCallback(
      (rawText: string) => {
        // Hardware keyboard a/p shortcut
        if (/[aA]/.test(rawText)) {
          setPeriodExplicit('am');
        } else if (/[pP]/.test(rawText)) {
          setPeriodExplicit('pm');
        }

        const digits = rawText.replace(/\D/g, '');
        const resolvedHour = hasValidHour ? value!.hour! : 0;

        if (digits === '') {
          justFocusedRef.current = null;
          setMinuteText('');
          if (hasValidHour) {
            onChange({ hour: resolvedHour, minute: 0, period: currentPeriod });
          }
          return;
        }

        let effective = digits;
        if (
          justFocusedRef.current === 'minute' &&
          minuteText.length > 0 &&
          digits.length > minuteText.length
        ) {
          effective = extractInsertedDigits(minuteText, digits);
        } else if (digits.length > 2) {
          effective = extractInsertedDigits(minuteText, digits).slice(-1);
        }
        justFocusedRef.current = null;

        if (effective.length === 1) {
          const d = effective;
          const m = parseInt(d, 10);
          if (d >= '0' && d <= '5') {
            setMinuteText(d);
            onChange({ hour: resolvedHour, minute: m, period: currentPeriod });
          } else {
            setMinuteText('0' + d);
            onChange({ hour: resolvedHour, minute: m, period: currentPeriod });
          }
          return;
        }

        const mNum = parseInt(effective, 10);
        if (mNum <= 59) {
          setMinuteText(effective);
          onChange({ hour: resolvedHour, minute: mNum, period: currentPeriod });
        } else {
          // First digit was 6-9 -> replace with 2nd digit
          const d2 = effective[1];
          const m2 = parseInt(d2, 10);
          setMinuteText(d2 <= '5' ? d2 : '0' + d2);
          onChange({ hour: resolvedHour, minute: m2, period: currentPeriod });
        }
      },
      [minuteText, hasValidHour, value, currentPeriod, onChange, setPeriodExplicit]
    );

    const handleMinuteKeyPress = useCallback(
      (e: any) => {
        const key = e?.nativeEvent?.key;
        if (key === 'Backspace' && minuteText === '') {
          hourRef.current?.focus();
        }
      },
      [minuteText]
    );

    const handlePillBackgroundPress = useCallback(() => {
      if (activeSectionRef.current === null) {
        hourRef.current?.focus();
      }
    }, []);

    const isActive = activeSection !== null;
    const webInputStyle =
      Platform.OS === 'web'
        ? ({
            outlineStyle: 'none',
            outlineWidth: 0,
            caretColor: '#000814',
          } as any)
        : null;

    return (
      <View style={styles.container}>
        {/* ── Pill Input Container ── */}
        <View
          style={[
            styles.pillContainer,
            error ? styles.pillBorderError : null,
            isActive ? styles.pillActiveBorder : null,
          ]}
        >
          {/* Background tap catcher for padding area (synchronous focus, non-focusable) */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handlePillBackgroundPress}
            accessible={false}
            focusable={false}
            {...(Platform.OS === 'web' ? ({ tabIndex: -1 } as any) : {})}
          />

          {/* ── Direct Segmented Inputs: [Hour] : [Minute] [am/pm] ── */}
          <View
            style={[
              styles.segmentsRow,
              clearable && isSet ? styles.segmentsRowClearable : null,
            ]}
          >
            {/* 1. Hour Direct TextInput */}
            <View
              style={[
                styles.segmentWrap,
                activeSection === 'hour' && styles.activeSegment,
              ]}
            >
              <TextInput
                ref={hourRef}
                value={hourText}
                onChangeText={handleHourChange}
                onFocus={handleHourFocus}
                onBlur={handleHourBlur}
                onSubmitEditing={() => minuteRef.current?.focus()}
                placeholder={placeholderHour}
                placeholderTextColor="rgba(192, 192, 204, 0.85)"
                keyboardType="number-pad"
                inputMode="numeric"
                returnKeyType="next"
                maxLength={3}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                selectTextOnFocus={false}
                accessibilityLabel={hourAccessibilityLabel || `${label} hour`}
                style={[
                  styles.hourInput,
                  !isSet && !isActive && styles.segmentInputEmpty,
                  activeSection === 'hour' && styles.segmentTextActive,
                  webInputStyle,
                ]}
              />
            </View>

            {/* Separator Colon */}
            <Text
              pointerEvents="none"
              style={[
                styles.colonText,
                !isSet && !isActive && styles.colonTextPlaceholder,
              ]}
            >
              :
            </Text>

            {/* 2. Minute Direct TextInput */}
            <View
              style={[
                styles.segmentWrap,
                activeSection === 'minute' && styles.activeSegment,
              ]}
            >
              <TextInput
                ref={minuteRef}
                value={minuteText}
                onChangeText={handleMinuteChange}
                onKeyPress={handleMinuteKeyPress}
                onFocus={handleMinuteFocus}
                onBlur={handleMinuteBlur}
                onSubmitEditing={() => {
                  if (onComplete) {
                    onComplete();
                  } else {
                    minuteRef.current?.blur();
                  }
                }}
                placeholder={placeholderMinute}
                placeholderTextColor="rgba(192, 192, 204, 0.85)"
                keyboardType="number-pad"
                inputMode="numeric"
                returnKeyType={returnKeyType}
                maxLength={3}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                selectTextOnFocus={false}
                accessibilityLabel={minuteAccessibilityLabel || `${label} minutes`}
                style={[
                  styles.minuteInput,
                  !isSet && !isActive && styles.segmentInputEmpty,
                  activeSection === 'minute' && styles.segmentTextActive,
                  webInputStyle,
                ]}
              />
            </View>

            {/* Space before period */}
            <View style={styles.periodSpacer} />

            {/* 3. Period Toggle (am / pm) */}
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.periodTouch}
              onPress={handleTogglePeriod}
              accessibilityRole="button"
              accessibilityLabel={periodAccessibilityLabel || `${label} am or pm`}
              accessibilityValue={{ text: currentPeriod }}
            >
              <Text
                style={[
                  styles.periodText,
                  !isSet && !isActive && styles.segmentTextPlaceholder,
                ]}
              >
                {currentPeriod}
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── Clear Button (Frame E1 / E5: circle-x 24x24) ── */}
          {clearable && isSet && (
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.clearBadgeButton}
              onPress={handleClear}
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label}`}
            >
              <CircleXBadgeIcon size={24} />
            </TouchableOpacity>
          )}
        </View>

        {/* ── Required Error Message ── */}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }
);

TimeSegmentInput.displayName = 'TimeSegmentInput';

export default TimeSegmentInput;

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  clearBadgeButton: {
    position: 'absolute',
    right: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  pillContainer: {
    width: '100%',
    height: 48.25,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'rgba(192, 192, 204, 0.60)',
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  pillBorderError: {
    borderColor: '#CC2929',
  },
  pillActiveBorder: {
    borderColor: 'rgba(0, 8, 20, 0.96)',
    borderWidth: 1.5,
  },
  segmentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  segmentsRowClearable: {
    paddingRight: 22,
  },
  segmentWrap: {
    paddingHorizontal: 3,
    paddingVertical: 2,
    borderRadius: 6,
    borderBottomWidth: 1.5,
    borderBottomColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSegment: {
    backgroundColor: 'rgba(0, 8, 20, 0.05)',
    borderBottomColor: 'rgba(0, 8, 20, 0.96)',
  },
  hourInput: {
    width: 28,
    height: 26,
    paddingVertical: 0,
    paddingHorizontal: 0,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#000814',
    includeFontPadding: false,
  },
  minuteInput: {
    width: 30,
    height: 26,
    paddingVertical: 0,
    paddingHorizontal: 0,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#000814',
    includeFontPadding: false,
  },
  segmentInputEmpty: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
  },
  segmentTextActive: {
    color: '#000814',
    fontWeight: '600',
  },
  colonText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: '#000814',
    marginHorizontal: 1,
    includeFontPadding: false,
  },
  colonTextPlaceholder: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    color: 'rgba(192, 192, 204, 0.85)',
  },
  periodSpacer: {
    width: 4,
  },
  periodTouch: {
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#000814',
    includeFontPadding: false,
  },
  segmentTextPlaceholder: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    color: 'rgba(192, 192, 204, 0.85)',
  },
  errorText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    color: '#CC2929',
    marginTop: 4,
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
});
