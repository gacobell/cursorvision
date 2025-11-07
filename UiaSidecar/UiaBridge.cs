using System.Collections.Immutable;
using System.Windows;
using System.Windows.Automation;

namespace UIASvc;

public class UiaBridge
{
    private static string Str(AutomationElement el, AutomationProperty property)
        => el.GetCurrentPropertyValue(property, true)?.ToString() ?? string.Empty;

    private static int[] RuntimeId(AutomationElement el)
        => (int[])(el.GetCurrentPropertyValue(AutomationElement.RuntimeIdProperty) ?? Array.Empty<int>());

    public object? ElementFromPoint(int x, int y)
    {
        var el = AutomationElement.FromPoint(new Point(x, y));
        return el is null ? null : Shape(el, 0);
    }

    public object? TreeFromPoint(int x, int y, int depth)
    {
        var el = AutomationElement.FromPoint(new Point(x, y));
        return el is null ? null : Shape(el, depth);
    }

    public bool Focus(int[] runtimeId)
    {
        var el = FromRuntimeId(runtimeId);
        if (el is null) return false;
        try
        {
            el.SetFocus();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private AutomationElement? FromRuntimeId(int[] runtimeId)
    {
        var walker = TreeWalker.RawViewWalker;
        var desktop = AutomationElement.RootElement;
        if (desktop is null) return null;

        var queue = new Queue<AutomationElement>();
        queue.Enqueue(desktop);

        while (queue.Count > 0)
        {
            var current = queue.Dequeue();
            if (RuntimeId(current).SequenceEqual(runtimeId))
            {
                return current;
            }

            var child = walker.GetFirstChild(current);
            while (child is not null)
            {
                queue.Enqueue(child);
                child = walker.GetNextSibling(child);
            }
        }
        return null;
    }

    private object Shape(AutomationElement el, int depth)
    {
        var rect = (Rect)el.GetCurrentPropertyValue(AutomationElement.BoundingRectangleProperty, true);
        var node = new
        {
            runtimeId = RuntimeId(el),
            name = Str(el, AutomationElement.NameProperty),
            controlType = Str(el, AutomationElement.ControlTypeProperty),
            className = Str(el, AutomationElement.ClassNameProperty),
            automationId = Str(el, AutomationElement.AutomationIdProperty),
            bbox = new
            {
                x = (int)rect.X,
                y = (int)rect.Y,
                w = (int)rect.Width,
                h = (int)rect.Height
            }
        };

        if (depth <= 0)
        {
            return node;
        }

        var walker = TreeWalker.ControlViewWalker;
        var children = new List<object>();
        var child = walker.GetFirstChild(el);
        while (child is not null)
        {
            children.Add(Shape(child, depth - 1));
            child = walker.GetNextSibling(child);
        }

        return new
        {
            node.runtimeId,
            node.name,
            node.controlType,
            node.className,
            node.automationId,
            node.bbox,
            children
        };
    }
}

